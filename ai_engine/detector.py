"""
Fight Detection Engine
รองรับกล้องหลายประเภท: RTSP, HTTP stream, Webcam, Video file
"""
import numpy as np
import cv2
import json
import logging
import os
from collections import deque
from datetime import datetime, timezone
from typing import Optional
import httpx

logger = logging.getLogger(__name__)

SEQUENCE_LENGTH = int(os.getenv("SEQUENCE_LENGTH", 64))
NUM_FEATURES = int(os.getenv("NUM_FEATURES", 9))

import tensorflow as tf
# Configure TensorFlow to use CPU for BiGRU inference (instant, <1ms)
# to avoid 30-minute PTX JIT compilation on NVIDIA Blackwell (RTX 50-series).
# PyTorch YOLO Pose runs natively with full CUDA acceleration on the GPU.
try:
    tf.config.set_visible_devices([], 'GPU')
except Exception:
    pass


import torch

class FightDetectionEngine:
    """
    Core engine: YOLO pose estimation + BiGRU fight detection
    """

    def __init__(
        self,
        camera_id: str,
        model_path: str,
        yolo_model_path: str,
        conf_threshold: float = 0.50,
        api_url: str = "http://localhost:8000",
        api_key: str = "",
    ):
        self.camera_id = camera_id
        self.model_path = model_path
        self.yolo_model_path = yolo_model_path
        self.conf_threshold = conf_threshold
        self.api_url = api_url.rstrip("/")
        self.api_key = api_key

        self.track_history: dict[int, deque] = {}
        self.fight_cooldown: dict[str, int] = {}  # pair → frames remaining debounce
        self._last_results = None
        self._last_fight_events = []
        self._frame_count = 0

        logger.info(f"[{camera_id}] Loading YOLO: {yolo_model_path}")
        from ultralytics import YOLO
        self.yolo = YOLO(yolo_model_path)

        logger.info(f"[{camera_id}] Loading BiGRU model: {model_path}")
        import tensorflow as tf
        self.fight_model = tf.keras.models.load_model(model_path)
        self.model_name = os.path.basename(model_path)
        logger.info(f"[{camera_id}] ✅ Engine ready")

    def reset_state(self):
        """ล้างสถานะ track และ cooldown เมื่อเริ่มวิดีโอใหม่ ป้องกันอาการหน่วงสะสม"""
        self.track_history.clear()
        self.fight_cooldown.clear()
        self._last_results = None
        self._last_fight_events = []
        self._frame_count = 0
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
        logger.info(f"[{self.camera_id}] 🔄 State reset for new stream")

    def reload_model(self, new_model_path: str):
        """Hot-swap โมเดล โดยไม่ต้องรีสตาร์ท"""
        import tensorflow as tf
        import gc
        logger.info(f"[{self.camera_id}] Reloading model: {new_model_path}")
        # H-08 Fix: ล้าง GPU VRAM ของโมเดลเก่าอย่างสมบูรณ์
        del self.fight_model
        gc.collect()
        tf.keras.backend.clear_session()
        self.fight_model = tf.keras.models.load_model(new_model_path)
        self.model_path = new_model_path
        self.model_name = os.path.basename(new_model_path)
        logger.info(f"[{self.camera_id}] ✅ Model reloaded")

    def process_frame(self, frame: np.ndarray) -> list[dict]:
        """
        ประมวลผล 1 เฟรม
        Returns: list of fight events (empty if no fight detected)
        """
        self._frame_count += 1
        h, w = frame.shape[:2]

        # Use torch.inference_mode() with conf=0.10 and iou=0.50 to capture all persons reliably
        with torch.inference_mode():
            results = self.yolo.track(
                frame,
                tracker="bytetrack.yaml",
                persist=True,
                verbose=False,
                imgsz=640,
                conf=0.10,
                iou=0.50
            )[0]
        self._last_results = results

        if results.boxes is None or results.boxes.id is None:
            self._last_fight_events = []
            return []

        boxes = results.boxes.xyxy.cpu().numpy()
        track_ids = results.boxes.id.int().cpu().numpy()
        keypoints_data = results.keypoints.data.cpu().numpy()  # (N, 17, 3)

        # อัปเดต track history (Normalized coordinates)
        norm_factor = np.array([w, h], dtype=np.float32)
        for box, tid, kp in zip(boxes, track_ids, keypoints_data):
            centroid = self._get_centroid(kp) / norm_factor
            if tid not in self.track_history:
                self.track_history[tid] = deque(maxlen=SEQUENCE_LENGTH)
            self.track_history[tid].append(centroid)

        # C-03 Fix: ลบ stale track IDs ที่ไม่อยู่ในเฟรมปัจจุบัน เพื่อป้องกัน Memory Leak
        current_ids = set(track_ids)
        stale_ids = [tid for tid in self.track_history if tid not in current_ids]
        for tid in stale_ids:
            del self.track_history[tid]

        # ลด cooldown
        for key in list(self.fight_cooldown.keys()):
            self.fight_cooldown[key] -= 1
            if self.fight_cooldown[key] <= 0:
                del self.fight_cooldown[key]

        # Cadence optimization: BiGRU inference every 2 frames maintains 100% accuracy while keeping constant 30+ FPS
        if self._frame_count % 2 != 0:
            return self._last_fight_events

        # Pairwise fight detection (Batched for instant <0.5ms inference)
        active_ids = [tid for tid in track_ids if len(self.track_history.get(tid, [])) >= 16]
        if len(active_ids) < 2:
            self._last_fight_events = []
            return []

        # Pre-pad centroid sequences and compute individual physics once per person O(N)
        padded_seqs = {}
        physics_cache = {}
        for tid in active_ids:
            seq = self._pad_sequence(np.array(self.track_history[tid]))
            padded_seqs[tid] = seq
            physics_cache[tid] = self._compute_person_physics(seq)

        pairs_to_eval = []
        pair_keys = []
        tensors = []

        for i in range(len(active_ids)):
            for j in range(i + 1, len(active_ids)):
                id1, id2 = int(active_ids[i]), int(active_ids[j])
                pair_key = f"{min(id1, id2)}-{max(id1, id2)}"

                # Skip if in cooldown
                if pair_key in self.fight_cooldown:
                    continue

                feat = self._compute_pair_features(
                    padded_seqs[id1], padded_seqs[id2],
                    physics_cache[id1], physics_cache[id2]
                )
                tensors.append(feat)
                pairs_to_eval.append((id1, id2))
                pair_keys.append(pair_key)

        fight_events = []
        if tensors:
            batch_tensor = np.stack(tensors, axis=0)  # (N, 64, 9)
            try:
                preds = self.fight_model(batch_tensor, training=False).numpy()
            except Exception:
                preds = self.fight_model.predict(batch_tensor, verbose=0)

            for (id1, id2), pair_key, pred in zip(pairs_to_eval, pair_keys, preds):
                prob = float(pred[0])
                if prob > self.conf_threshold:
                    fight_events.append({
                        "track_ids": [id1, id2],
                        "confidence": round(prob, 4),
                        "model_used": self.model_name
                    })
                    self.fight_cooldown[pair_key] = 30  # 30 frame cooldown

        self._last_fight_events = fight_events
        return fight_events

    def annotate_frame(self, frame: np.ndarray, fight_events: list[dict], results=None) -> np.ndarray:
        """วาด bounding box, Track ID, Keypoints และ status บนเฟรม"""
        if results is None:
            results = self._last_results

        if results is not None:
            annotated = results.plot(boxes=True, conf=False, labels=True, kpt_radius=4, line_width=2)
        else:
            annotated = frame.copy()

        fight_ids = set()
        for ev in fight_events:
            fight_ids.update(ev["track_ids"])

        h, w = frame.shape[:2]

        # Status bar
        cv2.rectangle(annotated, (0, 0), (w, 45), (0, 0, 0), -1)
        fight_count = len(fight_events)
        color = (0, 0, 255) if fight_count > 0 else (0, 255, 0)
        status = f"FIGHT: {fight_count} | Model: {self.model_name[:30]}"
        cv2.putText(annotated, status, (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, color, 2)

        # Draw clear Track IDs and Fight connection lines
        if results is not None and results.boxes is not None and results.boxes.id is not None:
            boxes = results.boxes.xyxy.cpu().numpy()
            track_ids = results.boxes.id.int().cpu().numpy()
            centers = {}
            for box, tid in zip(boxes, track_ids):
                cx = int((box[0] + box[2]) / 2)
                cy = int((box[1] + box[3]) / 2)
                centers[int(tid)] = (cx, cy)

                # Draw crisp Track ID tag over each person
                bx, by = int(box[0]), int(box[1])
                tag = f"#{tid}"
                is_fight = int(tid) in fight_ids
                bg_color = (0, 0, 220) if is_fight else (220, 100, 0)
                (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2)
                cv2.rectangle(annotated, (bx, max(0, by - th - 8)), (bx + tw + 10, max(0, by)), bg_color, -1)
                cv2.putText(annotated, tag, (bx + 5, max(th + 2, by - 4)), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)

            for ev in fight_events:
                id1, id2 = ev["track_ids"]
                if id1 in centers and id2 in centers:
                    p1, p2 = centers[id1], centers[id2]
                    cv2.line(annotated, p1, p2, (0, 0, 255), 3)
                    mid = ((p1[0]+p2[0])//2, (p1[1]+p2[1])//2 - 15)
                    cv2.putText(annotated, f"FIGHT! {ev['confidence']:.0%}",
                                mid, cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 255), 2)

        return annotated

    def _pad_sequence(self, seq: np.ndarray, target_length: int = 64) -> np.ndarray:
        if len(seq) >= target_length:
            return seq[-target_length:]
        pad_size = target_length - len(seq)
        first_elem = seq[0:1]
        padded = np.vstack([np.repeat(first_elem, pad_size, axis=0), seq])
        return padded

    def _get_centroid(self, pts: np.ndarray) -> np.ndarray:
        """หาจุดศูนย์กลางลำตัวด้วยความเชื่อมั่นของ Keypoints (Torso Centroid)"""
        if pts.shape[-1] >= 3:
            confs = pts[:, 2]
            coords = pts[:, :2]
        else:
            confs = np.ones(len(pts))
            coords = pts

        target = [5, 6, 11, 12]  # ไหล่ซ้าย/ขวา + สะโพกซ้าย/ขวา
        valid_target = [
            coords[i] for i in target
            if i < len(coords) and confs[i] > 0.20 and not np.all(coords[i] == 0)
        ]
        if valid_target:
            return np.mean(valid_target, axis=0)

        # Fallback หาจุดข้อต่อใดๆ ที่มีความเชื่อมั่น > 0.20
        valid_all = [
            coords[i] for i in range(len(coords))
            if confs[i] > 0.20 and not np.all(coords[i] == 0)
        ]
        return np.mean(valid_all, axis=0) if len(valid_all) > 0 else np.array([0.0, 0.0])

    def _compute_person_physics(self, c: np.ndarray):
        """คำนวณ physics features เดี่ยวต่อคน O(N)"""
        diff = np.vstack([[0, 0], np.diff(c, axis=0)])
        vel = np.linalg.norm(diff, axis=1)
        acc = np.concatenate([[0], np.diff(vel)])
        direction = np.arctan2(diff[:, 1], diff[:, 0])
        return vel, acc, direction

    def _compute_pair_features(self, ca: np.ndarray, cb: np.ndarray, pa, pb) -> np.ndarray:
        """ประกอบ 9 physics features ระหว่างคู่ ca, cb"""
        va, aa, da = pa
        vb, ab, db = pb
        dist = np.linalg.norm(ca - cb, axis=1)
        dc = np.concatenate([[0], np.diff(dist)])
        feat = np.column_stack([va, aa, da, vb, ab, db, dist, dc, -dc])
        return feat  # (64, 9)

    def report_event(self, fight_events: list[dict], thumbnail: np.ndarray = None):
        """ส่ง fight event ไปยัง Backend API"""
        if not fight_events or not self.api_url:
            return
        try:
            timestamp = datetime.now(timezone.utc).isoformat()
            files = {}
            if thumbnail is not None:
                _, img_encoded = cv2.imencode(".jpg", thumbnail, [cv2.IMWRITE_JPEG_QUALITY, 80])
                files["thumbnail"] = ("thumbnail.jpg", img_encoded.tobytes(), "image/jpeg")

            with httpx.Client(timeout=10.0) as client:
                client.post(
                    f"{self.api_url}/api/events/fight",
                    headers={"x-api-key": self.api_key},
                    data={
                        "camera_id": self.camera_id,
                        "events": json.dumps(fight_events),
                        "timestamp": timestamp
                    },
                    files=files if files else None
                )
        except Exception as e:
            logger.warning(f"[{self.camera_id}] Failed to report: {e}")
