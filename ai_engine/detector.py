import sys

def _get_int_max_str_digits() -> int:
    return 4300

def _set_int_max_str_digits(maxdigits: int) -> None:
    pass

if not hasattr(sys, 'get_int_max_str_digits'):
    sys.get_int_max_str_digits = _get_int_max_str_digits

if not hasattr(sys, 'set_int_max_str_digits'):
    sys.set_int_max_str_digits = _set_int_max_str_digits

import numpy as np
import cv2
import json
import logging
import os
import time
from collections import deque
from datetime import datetime, timezone
from typing import Optional
import httpx

logger = logging.getLogger(__name__)

SEQUENCE_LENGTH = int(os.getenv("SEQUENCE_LENGTH", 64))
NUM_FEATURES = int(os.getenv("NUM_FEATURES", 9))

# TensorFlow is lazily imported only if a legacy .keras / .h5 model is loaded

import torch
import torch.nn as nn
import torch.nn.functional as F

class ExactBiGRU(nn.Module):
    def __init__(self, input_dim=9, hidden_dim=64):
        super().__init__()
        self.gru1_fwd = nn.GRUCell(input_dim, hidden_dim)
        self.gru1_bwd = nn.GRUCell(input_dim, hidden_dim)
        self.bn1 = nn.BatchNorm1d(hidden_dim * 2, eps=1e-3)
        
        self.gru2_fwd = nn.GRUCell(hidden_dim * 2, hidden_dim)
        self.gru2_bwd = nn.GRUCell(hidden_dim * 2, hidden_dim)
        self.bn2 = nn.BatchNorm1d(hidden_dim * 2, eps=1e-3)
        
        self.fc1 = nn.Linear(hidden_dim * 2, 32)
        self.relu = nn.ReLU()
        self.fc2 = nn.Linear(32, 1)
        self.sigmoid = nn.Sigmoid()

    def forward(self, x):
        # x: (Batch, 64, 9)
        B, T, D = x.shape
        h_fwd = torch.zeros(B, 64, device=x.device)
        h_bwd = torch.zeros(B, 64, device=x.device)
        out_fwd, out_bwd = [], []
        for t in range(T):
            h_fwd = self.gru1_fwd(x[:, t, :], h_fwd)
            out_fwd.append(h_fwd)
            h_bwd = self.gru1_bwd(x[:, T - 1 - t, :], h_bwd)
            out_bwd.append(h_bwd)
        out_bwd.reverse()
        
        out_seq1 = torch.cat([torch.stack(out_fwd, dim=1), torch.stack(out_bwd, dim=1)], dim=-1)
        out_seq1_bn = self.bn1(out_seq1.transpose(1, 2)).transpose(1, 2)
        
        h_fwd2 = torch.zeros(B, 64, device=x.device)
        h_bwd2 = torch.zeros(B, 64, device=x.device)
        for t in range(T):
            h_fwd2 = self.gru2_fwd(out_seq1_bn[:, t, :], h_fwd2)
            h_bwd2 = self.gru2_bwd(out_seq1_bn[:, T - 1 - t, :], h_bwd2)
            
        out_last2 = torch.cat([h_fwd2, h_bwd2], dim=-1)
        out_last2_bn = self.bn2(out_last2)
        
        x_dense = self.relu(self.fc1(out_last2_bn))
        prob = self.sigmoid(self.fc2(x_dense))
        return prob

class Attention(nn.Module):
    def __init__(self, hidden_dim):
        super().__init__()
        self.w = nn.Linear(hidden_dim, 1)

    def forward(self, rnn_out):
        scores = self.w(rnn_out)  # (B, T, 1)
        weights = F.softmax(scores, dim=1)  # (B, T, 1)
        context = torch.sum(weights * rnn_out, dim=1)  # (B, hidden_dim)
        return context, weights

class FightBiLSTMWithAttention(nn.Module):
    def __init__(self, input_dim=57, hidden_dim=64, num_classes=2):
        super().__init__()
        self.rnn = nn.LSTM(
            input_size=input_dim,
            hidden_size=hidden_dim,
            batch_first=True,
            bidirectional=True
        )
        self.attn = Attention(hidden_dim * 2)
        self.head = nn.Sequential(
            nn.Linear(hidden_dim * 2, 64),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(64, num_classes)
        )

    def forward(self, x):
        rnn_out, _ = self.rnn(x)  # (B, T, 128)
        context, _ = self.attn(rnn_out)  # (B, 128)
        logits = self.head(context)  # (B, 2)
        return logits

class FightDetectionEngine:
    """
    Core engine: YOLO pose estimation + (BiGRU GPU / BiGRU Keras / BiLSTM-Attention) fight detection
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

        # Per-pair state. Each entry only holds frames where BOTH people were tracked,
        # exactly like the training windows (step 4 used the frames common to both tracks).
        self.pair_states: dict[str, dict] = {}
        self.smoothing_window: int = max(1, int(os.getenv("SMOOTHING_WINDOW", "7")))
        self.frame_index = 0
        self.active_alerts: dict[str, dict] = {}  # pair_key -> last alert event, for drawing
        self.frame_times_ms: deque = deque(maxlen=120)  # measured time per processed frame
        self._last_results = None

        logger.info(f"[{camera_id}] Loading YOLO: {yolo_model_path}")
        from ultralytics import YOLO
        self.yolo = YOLO(yolo_model_path)

        self._load_fight_model(model_path)
        logger.info(f"[{camera_id}] [ENGINE] Engine ready")

    def _load_fight_model(self, model_path: str):
        self.model_path = model_path
        self.model_name = os.path.basename(model_path)
        device = "cuda" if torch.cuda.is_available() else "cpu"
        self.device = torch.device(device)
        
        if model_path.endswith(".pt") or model_path.endswith(".pth"):
            self.is_pytorch = True
            # weights_only=True: load tensors only, never run code pickled inside the file
            # (an uploaded .pt could otherwise execute commands on this machine).
            state_dict = torch.load(model_path, map_location=self.device, weights_only=True)
            if "model" in state_dict and isinstance(state_dict["model"], dict):
                state_dict = state_dict["model"]
            
            is_bigru = any("gru" in k or "bn" in k or "fc" in k for k in state_dict.keys()) or "bigru" in model_path.lower()
            if is_bigru:
                self.is_bigru_gpu = True
                self.sequence_length = 64
                self.num_features = 9
                logger.info(f"[{self.camera_id}] Loading Exact BiGRU GPU Model (9 features): {model_path}")
                self.fight_model = ExactBiGRU(input_dim=9, hidden_dim=64).to(self.device)
                self.fight_model.load_state_dict(state_dict)
                self.fight_model.eval()
            else:
                self.is_bigru_gpu = False
                self.sequence_length = 24
                self.num_features = 57
                logger.info(f"[{self.camera_id}] Loading PyTorch BiLSTM+Attention model (57 features): {model_path}")
                self.fight_model = FightBiLSTMWithAttention(input_dim=57, hidden_dim=64, num_classes=2).to(self.device)
                self.fight_model.load_state_dict(state_dict, strict=False)
                self.fight_model.eval()
        else:
            self.is_pytorch = False
            self.is_bigru_gpu = False
            self.sequence_length = SEQUENCE_LENGTH
            self.num_features = NUM_FEATURES
            logger.info(f"[{self.camera_id}] Loading Keras model: {model_path}")
            import tensorflow as tf
            self.fight_model = tf.keras.models.load_model(model_path)

    def reload_model(self, new_model_path: str):
        """Hot-swap โมเดล โดยไม่ต้องรีสตาร์ท"""
        import gc
        logger.info(f"[{self.camera_id}] Reloading model: {new_model_path}")
        del self.fight_model
        gc.collect()
        if not (new_model_path.endswith(".pt") or new_model_path.endswith(".pth")):
            import tensorflow as tf
            tf.keras.backend.clear_session()
        self._load_fight_model(new_model_path)
        self.reset_state()  # histories/scores from the old model are not comparable
        logger.info(f"[{self.camera_id}] [ENGINE] Model reloaded")

    def reset_state(self):
        """Forget all tracks, pair histories, scores and alerts (call when a new video starts)."""
        self.pair_states.clear()
        self.active_alerts.clear()
        self.frame_index = 0
        self._last_results = None

    # How many frames to wait between two predictions for the same pair.
    # The 9-feature BiGRU was trained on 64-frame windows taken every 32 frames, and its
    # moving average (W=7) was evaluated over consecutive windows, so it predicts every 32 frames.
    @property
    def prediction_stride(self) -> int:
        default = "32" if self.num_features == 9 else "1"
        return max(1, int(os.getenv("PREDICTION_STRIDE", default)))

    @staticmethod
    def _torso_centroid(kp_norm: np.ndarray) -> Optional[np.ndarray]:
        """Mean of shoulders and hips (COCO 5, 6, 11, 12) in 0-1 coordinates, as in training.

        Keypoints with confidence < 0.5 are treated as not visible. Falls back to all
        visible keypoints; returns None if nothing is visible.
        """
        xy = kp_norm[:, :2]
        visible = kp_norm[:, 2] >= 0.5 if kp_norm.shape[1] > 2 else ~np.all(xy == 0, axis=1)
        visible &= ~np.all(xy == 0, axis=1)
        torso = [xy[i] for i in (5, 6, 11, 12) if visible[i]]
        if torso:
            return np.mean(torso, axis=0)
        if visible.any():
            return xy[visible].mean(axis=0)
        return None

    def process_frame(self, frame: np.ndarray) -> list[dict]:
        """
        Process one frame.

        Returns a fight event for every pair whose score was updated on THIS frame and whose
        smoothed score is at or above the threshold. During an ongoing fight that is about one
        event per prediction stride (32 frames), so callers can report events as they come.
        """
        t_start = time.perf_counter()
        try:
            return self._process_frame(frame)
        finally:
            self.frame_times_ms.append((time.perf_counter() - t_start) * 1000.0)

    def _process_frame(self, frame: np.ndarray) -> list[dict]:
        self.frame_index += 1
        h, w = frame.shape[:2]
        with torch.inference_mode():
            results = self.yolo.track(frame, tracker="bytetrack.yaml", persist=True, verbose=False)[0]
        self._last_results = results

        people: dict[int, dict] = {}
        if results.boxes is not None and results.boxes.id is not None and results.keypoints is not None:
            boxes = results.boxes.xyxy.cpu().numpy()
            track_ids = results.boxes.id.int().cpu().numpy()
            keypoints_data = results.keypoints.data.cpu().numpy()  # (N, 17, 3) pixels + confidence
            scale = np.array([w, h, 1.0], dtype=np.float64)
            for box, tid, kp in zip(boxes, track_ids, keypoints_data):
                kp_norm = kp.astype(np.float64) / scale
                torso = self._torso_centroid(kp_norm)
                if torso is None:
                    continue
                people[int(tid)] = {
                    "torso": torso,
                    "box_center": np.array([(box[0] + box[2]) / 2 / w, (box[1] + box[3]) / 2 / h]),
                    "height": (box[3] - box[1]) / h,
                    "kp": kp_norm,
                }

        seq_len = self.sequence_length
        stride = self.prediction_stride
        due: list[str] = []
        ids = sorted(people)
        for i in range(len(ids)):
            for j in range(i + 1, len(ids)):
                a, b = people[ids[i]], people[ids[j]]
                pair_key = f"{ids[i]}-{ids[j]}"
                state = self.pair_states.get(pair_key)
                if state is None:
                    # Only start following people who stand close to each other
                    # (training pairs: distance < 2.5 x person height).
                    if np.linalg.norm(a["torso"] - b["torso"]) > 2.5 * max(a["height"], b["height"]):
                        continue
                    state = self.pair_states[pair_key] = {
                        "ids": (ids[i], ids[j]),
                        "frames": deque(maxlen=seq_len),
                        "scores": deque(maxlen=self.smoothing_window),
                        "since_pred": 0,
                        "last_seen": 0,
                    }
                state["frames"].append((a, b))
                state["last_seen"] = self.frame_index
                state["since_pred"] += 1
                if len(state["frames"]) == seq_len and (not state["scores"] or state["since_pred"] >= stride):
                    due.append(pair_key)

        # Forget pairs that have not been seen together for a full window.
        for key in [k for k, st in self.pair_states.items() if self.frame_index - st["last_seen"] > seq_len]:
            del self.pair_states[key]
            self.active_alerts.pop(key, None)
        for key in [k for k, ev in self.active_alerts.items()
                    if not all(t in people for t in ev["track_ids"])]:
            self.active_alerts.pop(key, None)

        if not due:
            return []

        batch = np.stack([self._pair_features(self.pair_states[k]) for k in due]).astype(np.float32)
        probs = self._predict(batch)

        fight_events = []
        for key, raw_prob in zip(due, probs):
            state = self.pair_states[key]
            state["scores"].append(float(raw_prob))
            state["since_pred"] = 0
            prob = float(np.mean(state["scores"]))  # causal moving average over window scores
            if prob >= self.conf_threshold:
                event = {
                    "track_ids": list(state["ids"]),
                    "confidence": round(prob, 4),
                    "model_used": self.model_name,
                }
                fight_events.append(event)
                self.active_alerts[key] = event
            else:
                self.active_alerts.pop(key, None)
        return fight_events

    def _pair_features(self, state: dict) -> np.ndarray:
        frames = list(state["frames"])
        if self.num_features == 9:
            ca = np.array([f[0]["torso"] for f in frames])
            cb = np.array([f[1]["torso"] for f in frames])
            return self._compute_features(ca, cb)[0]
        # 57-feature BiLSTM-Attention model: keeps its original inputs (box centres + keypoints).
        ca = np.array([f[0]["box_center"] for f in frames])
        cb = np.array([f[1]["box_center"] for f in frames])
        kp_a = np.array([f[0]["kp"] for f in frames])
        kp_b = np.array([f[1]["kp"] for f in frames])
        return self._compute_57_features(kp_a, kp_b, ca, cb, target_len=self.sequence_length)[0]

    def _predict(self, batch: np.ndarray) -> np.ndarray:
        if self.is_pytorch:
            tensor = torch.tensor(batch, dtype=torch.float32, device=self.device)
            with torch.inference_mode():
                out = self.fight_model(tensor)
                if not getattr(self, "is_bigru_gpu", False):
                    out = F.softmax(out, dim=-1)[:, 1]
            return out.cpu().numpy().reshape(-1)
        try:
            return self.fight_model(batch, training=False).numpy().reshape(-1)
        except Exception:
            return self.fight_model.predict(batch, verbose=0).reshape(-1)

    def annotate_frame(self, frame: np.ndarray, fight_events: list[dict], results=None) -> np.ndarray:
        """วาด bounding box, skeleton และสถานะบนเฟรมด้วยความเร็วสูงพิเศษ (1ms vs 70ms)"""
        if results is None:
            results = self._last_results

        # Pairs that are in alert stay red between predictions (a new score comes every 32 frames).
        fight_events = list(fight_events) + [ev for ev in self.active_alerts.values() if ev not in fight_events]
        fight_ids = set()
        for ev in fight_events:
            fight_ids.update(ev["track_ids"])

        # 1. วาด Bounding Box + Skeletons ด้วย Fast OpenCV C++ Primitives
        annotated = frame.copy()
        if results is not None:
            # Skeletons connections
            skeleton_pairs = [
                (0, 1), (0, 2), (1, 3), (2, 4),
                (5, 6), (5, 7), (7, 9), (6, 8), (8, 10),
                (5, 11), (6, 12), (11, 12),
                (11, 13), (13, 15), (12, 14), (14, 16)
            ]
            if results.keypoints is not None and results.keypoints.data is not None:
                kpts = results.keypoints.data.cpu().numpy()
                for person_kpts in kpts:
                    pts = person_kpts[:, :2].astype(int)
                    confs = person_kpts[:, 2] if person_kpts.shape[1] > 2 else np.ones(len(pts))
                    for p1, p2 in skeleton_pairs:
                        if p1 < len(pts) and p2 < len(pts):
                            pt1, pt2 = pts[p1], pts[p2]
                            # กรองพิกัด (0,0) และจุดที่ถูกบดบังทิ้ง ไม่ให้ลากเส้นหลุดออกนอกกรอบ
                            if pt1[0] > 5 and pt1[1] > 5 and pt2[0] > 5 and pt2[1] > 5 and confs[p1] > 0.4 and confs[p2] > 0.4:
                                cv2.line(annotated, (int(pt1[0]), int(pt1[1])), (int(pt2[0]), int(pt2[1])), (255, 200, 0), 2, cv2.LINE_AA)
                    for i, pt in enumerate(pts):
                        if pt[0] > 5 and pt[1] > 5 and confs[i] > 0.4:
                            cv2.circle(annotated, (int(pt[0]), int(pt[1])), 3, (0, 100, 255), -1, cv2.LINE_AA)

            # Bounding boxes and IDs
            if results.boxes is not None and len(results.boxes) > 0:
                boxes = results.boxes.xyxy.cpu().numpy()
                track_ids = results.boxes.id.int().cpu().numpy() if results.boxes.id is not None else None
                for idx, box in enumerate(boxes):
                    tid = int(track_ids[idx]) if track_ids is not None else None
                    is_fighting = (tid in fight_ids) if tid is not None else False
                    color = (0, 0, 255) if is_fighting else (0, 255, 0)
                    x1, y1, x2, y2 = map(int, box[:4])
                    cv2.rectangle(annotated, (x1, y1), (x2, y2), color, 2)
                    label = f"ID:{tid}" if tid is not None else f"{float(results.boxes.conf[idx]):.2f}"
                    cv2.putText(annotated, label, (x1, max(20, y1 - 5)), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2, cv2.LINE_AA)

        # 2. Fight pair connecting lines (เมื่อเกิดเหตุทะเลาะวิวาท)
        if results is not None and results.boxes is not None and results.boxes.id is not None:
            boxes = results.boxes.xyxy.cpu().numpy()
            track_ids = results.boxes.id.int().cpu().numpy()
            centers = {}
            for box, tid in zip(boxes, track_ids):
                cx = int((box[0] + box[2]) / 2)
                cy = int((box[1] + box[3]) / 2)
                centers[int(tid)] = (cx, cy)

            for ev in fight_events:
                id1, id2 = ev["track_ids"]
                if id1 in centers and id2 in centers:
                    p1, p2 = centers[id1], centers[id2]
                    cv2.line(annotated, p1, p2, (0, 0, 255), 3)
                    mid = ((p1[0]+p2[0])//2, (p1[1]+p2[1])//2 - 10)
                    cv2.putText(annotated, f"FIGHT! {ev['confidence']:.0%}",
                                mid, cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2)

        return annotated

    def _pad_sequence(self, seq: np.ndarray, target_length: int = 64) -> np.ndarray:
        if len(seq) >= target_length:
            return seq[-target_length:]
        pad_size = target_length - len(seq)
        first_elem = seq[0:1]
        padded = np.vstack([np.repeat(first_elem, pad_size, axis=0), seq])
        return padded

    def _pad_kp_sequence(self, seq: np.ndarray, target_length: int = 24) -> np.ndarray:
        if len(seq) >= target_length:
            return seq[-target_length:]
        pad_size = target_length - len(seq)
        first_elem = seq[0:1]
        padded = np.vstack([np.repeat(first_elem, pad_size, axis=0), seq])
        return padded

    def _get_centroid(self, pts: np.ndarray) -> np.ndarray:
        target = [5, 6, 11, 12]  # ไหล่ + สะโพก
        valid = [pts[i] for i in target if i < len(pts) and not np.all(pts[i] == 0)]
        if valid:
            return np.mean(valid, axis=0)
        valid_all = pts[~np.all(pts == 0, axis=1)]
        return np.mean(valid_all, axis=0) if len(valid_all) > 0 else np.array([0.0, 0.0])

    def _compute_features(self, ca: np.ndarray, cb: np.ndarray) -> np.ndarray:
        """คำนวณ 9 physics features → (1, 64, 9) สำหรับโมเดล Keras BiGRU"""
        def physics(c):
            diff = np.vstack([[0, 0], np.diff(c, axis=0)])
            vel = np.linalg.norm(diff, axis=1)
            acc = np.concatenate([[0], np.diff(vel)])
            direction = np.arctan2(diff[:, 1], diff[:, 0])
            return vel, acc, direction

        va, aa, da = physics(ca)
        vb, ab, db = physics(cb)
        dist = np.linalg.norm(ca - cb, axis=1)
        dc = np.concatenate([[0], np.diff(dist)])
        feat = np.stack([va, aa, da, vb, ab, db, dist, dc, -dc], axis=1)
        return np.expand_dims(feat, 0)  # (1, 64, 9)

    def _compute_57_features(self, kp_a: np.ndarray, kp_b: np.ndarray, ca: np.ndarray, cb: np.ndarray, target_len: int = 24) -> np.ndarray:
        """คำนวณ 57 features (Physics 6 + Relative Keypoints 51) สำหรับโมเดล PyTorch BiLSTM+Attention"""
        kp_a = self._pad_kp_sequence(kp_a, target_len)
        kp_b = self._pad_kp_sequence(kp_b, target_len)
        ca = self._pad_sequence(ca, target_len)
        cb = self._pad_sequence(cb, target_len)

        diff_a = np.vstack([[0, 0], np.diff(ca, axis=0)])
        va = np.linalg.norm(diff_a, axis=1)
        aa = np.concatenate([[0], np.diff(va)])
        
        diff_b = np.vstack([[0, 0], np.diff(cb, axis=0)])
        vb = np.linalg.norm(diff_b, axis=1)
        ab = np.concatenate([[0], np.diff(vb)])
        
        dist = np.linalg.norm(ca - cb, axis=1)
        approach = -np.concatenate([[0], np.diff(dist)])
        
        physics_6 = np.column_stack([va, aa, vb, ab, dist, approach])
        
        kp_diff = (kp_b[:, :, :2] - kp_a[:, :, :2]).reshape(target_len, 34)
        kp_conf = (kp_a[:, :, 2] * kp_b[:, :, 2]).reshape(target_len, 17)
        
        feat_57 = np.hstack([physics_6, kp_diff, kp_conf])
        return np.expand_dims(feat_57, 0)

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
