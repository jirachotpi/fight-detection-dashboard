# -*- coding: utf-8 -*-
"""
Video Semantic Indexer & VLM Feature Extraction Module
======================================================
วิเคราะห์ไฟล์วิดีโอแบบแบ่งช่วงเวลา (Interval / Shot Segmentation)
ตรวจจับบุคคล (YOLO-Pose), สีเสื้อผ้า, ท่าทาง/พฤติกรรม และสร้างคำบรรยายเชิงความหมาย
พร้อมภาพ Thumbnail ประจำช่วงเวลา สำหรับระบบ Semantic Video Search
"""

import os
import cv2
import numpy as np
import logging
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional, Callable

logger = logging.getLogger(__name__)

COLOR_MAP = {
    "shirtless": ("ถอดเสื้อ (ไม่สวมเสื้อ)", ["ถอดเสื้อ", "ไม่สวมเสื้อ", "shirtless", "bare chest"]),
    "black": ("สีดำ/สีเข้ม", ["ดำ", "สีดำ", "เสื้อดำ", "กางเกงดำ", "black", "dark"]),
    "white": ("สีขาว", ["ขาว", "สีขาว", "เสื้อขาว", "กางเกงขาว", "white", "bright"]),
    "gray": ("สีเทา", ["เทา", "สีเทา", "เสื้อเทา", "กางเกงเทา", "gray", "grey"]),
    "brown": ("สีน้ำตาล", ["น้ำตาล", "สีน้ำตาล", "เสื้อน้ำตาล", "กางเกงน้ำตาล", "brown"]),
    "red": ("สีแดง", ["แดง", "สีแดง", "เสื้อแดง", "กางเกงแดง", "red"]),
    "orange": ("สีส้ม", ["ส้ม", "สีส้ม", "เสื้อส้ม", "orange"]),
    "yellow": ("สีเหลือง", ["เหลือง", "สีเหลือง", "เสื้อเหลือง", "yellow"]),
    "green": ("สีเขียว", ["เขียว", "สีเขียว", "เสื้อเขียว", "green"]),
    "blue": ("สีน้ำเงิน/สียีนส์", ["น้ำเงิน", "ฟ้า", "สียีนส์", "ยีนส์", "เสื้อน้ำเงิน", "กางเกงยีนส์", "blue", "jeans"]),
    "purple": ("สีม่วง", ["ม่วง", "สีม่วง", "เสื้อม่วง", "purple"]),
    "multicolor": ("หลากสี", ["หลากสี", "multicolor"])
}

UPPER_BODY_KEYS = [
    "shirtless", "black", "white", "gray", "brown", "blue", "red", "green", "yellow", "orange"
]
UPPER_BODY_PROMPTS = [
    "shirtless bare chest no shirt",
    "black shirt or black jacket or black t-shirt",
    "white shirt or white t-shirt",
    "grey shirt or grey t-shirt",
    "brown shirt or brown jacket",
    "blue shirt or blue t-shirt",
    "red shirt or red t-shirt",
    "green shirt",
    "yellow shirt",
    "orange shirt"
]

LOWER_BODY_KEYS = [
    "black", "gray", "blue", "white", "brown", "red", "green"
]
LOWER_BODY_PROMPTS = [
    "black pants or dark trousers",
    "grey pants or grey sweatpants",
    "blue jeans or blue denim pants",
    "white pants or light shorts",
    "brown pants",
    "red pants",
    "green pants"
]


# เฉพาะเหตุการณ์และวัตถุระดับฉาก (ไม่รวมสีเสื้อผ้าซึ่งจะวิเคราะห์จากตัวบุคคลโดยตรง)
ZERO_SHOT_CONCEPTS = [
    ("คนยืน", "a person standing"),
    ("คนเดิน", "a person walking"),
    ("คนวิ่ง", "a person running fast"),
    ("คนล้มลงกับพื้น", "a person falling on the ground"),
    ("คนสวมหมวกกันน็อก", "wearing helmet"),
    ("คนสะพายกระเป๋าเป้", "wearing backpack"),
    ("คนขี่จักรยาน", "riding bicycle"),
    ("รถมอเตอร์ไซค์", "motorcycle"),
    ("รถยนต์", "car on road"),
    ("การต่อสู้ทะเลาะวิวาท", "fighting violence brawl punch kick"),
    ("กลุ่มคนหลายคน", "crowd of people"),
]


def _classify_clothing_color_hsv(crop_bgr: np.ndarray) -> str:
    """จำแนกสีเสื้อผ้าสำรองด้วยระบบ HSV (เมื่อไม่มี CLIP หรือภาพเล็กเกินไป)"""
    if crop_bgr is None or crop_bgr.size == 0 or crop_bgr.shape[0] < 5 or crop_bgr.shape[1] < 5:
        return "multicolor"

    try:
        hsv = cv2.cvtColor(crop_bgr, cv2.COLOR_BGR2HSV)
        s = hsv[:, :, 1]
        v = hsv[:, :, 2]

        mean_s = float(np.mean(s))
        mean_v = float(np.mean(v))

        if mean_v < 60:
            return "black"
        elif mean_v > 190 and mean_s < 50:
            return "white"
        elif mean_s < 65:  # ความอิ่มตัวสีต่ำถือเป็นโทนเทา/สีกลาง ป้องกันหลุดไปเป็นสีแดง
            return "gray"

        median_h = float(np.median(hsv[:, :, 0]))
        # สีแดงแท้จริงต้องมีความสดของสีสูง (Saturation >= 80)
        if (median_h < 12 or median_h > 168) and mean_s >= 80:
            return "red"
        elif 12 <= median_h < 25:
            return "brown" if mean_v < 130 else "orange"
        elif 25 <= median_h < 35:
            return "yellow"
        elif 35 <= median_h < 85:
            return "green"
        elif 85 <= median_h < 135:
            return "blue"
        elif 135 <= median_h < 168:
            return "purple"
        return "gray"
    except Exception:
        return "gray"



def _format_time_label(seconds: float) -> str:
    """แปลงวินาทีเป็นข้อความ MM:SS"""
    m = int(seconds // 60)
    s = int(seconds % 60)
    return f"{m:02d}:{s:02d}"


class VideoSemanticIndexer:
    def __init__(self, yolo_model_path: Optional[str] = None, output_thumb_dir: Optional[str] = None):
        """
        เครื่องมือวิเคราะห์และสร้าง Semantic Index สำหรับไฟล์วิดีโอ
        """
        base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
        
        if yolo_model_path is None:
            self.yolo_model_path = os.path.join(base_dir, "ai_engine", "models", "yolo11n-pose.pt")
        else:
            self.yolo_model_path = yolo_model_path

        if output_thumb_dir is None:
            self.output_thumb_dir = os.path.join(base_dir, "backend", "thumbnails", "semantic")
        else:
            self.output_thumb_dir = output_thumb_dir

        os.makedirs(self.output_thumb_dir, exist_ok=True)

        self._yolo = None
        self._clip = None
        self._concept_embs = None

    def _get_yolo(self):
        if self._yolo is None:
            from ultralytics import YOLO
            if not os.path.exists(self.yolo_model_path):
                raise FileNotFoundError(f"YOLO model not found at: {self.yolo_model_path}")
            self._yolo = YOLO(self.yolo_model_path)
        return self._yolo

    def _get_clip(self):
        if self._clip is None:
            try:
                from ai_engine.multimodal_clip_engine import get_clip_engine
                self._clip = get_clip_engine()
            except Exception:
                try:
                    from multimodal_clip_engine import get_clip_engine
                    self._clip = get_clip_engine()
                except Exception as e:
                    logger.warning(f"Could not initialize Multimodal CLIP engine: {e}")
                    self._clip = None

        if self._clip is not None and self._concept_embs is None:
            try:
                self._concept_embs = [self._clip.encode_text(c[1]) for c in ZERO_SHOT_CONCEPTS]
                self._upper_embs = [self._clip.encode_text(p) for p in UPPER_BODY_PROMPTS]
                self._lower_embs = [self._clip.encode_text(p) for p in LOWER_BODY_PROMPTS]
            except Exception as e:
                logger.warning(f"Failed to pre-encode concept/clothing embeddings: {e}")

        return self._clip

    def _classify_upper_body(self, crop_bgr: np.ndarray, is_lying: bool = False, full_person_crop: Optional[np.ndarray] = None) -> tuple[str, list[str]]:
        if crop_bgr is None or crop_bgr.size == 0 or crop_bgr.shape[0] < 8 or crop_bgr.shape[1] < 8:
            return "multicolor", []
        extra_tags = []
        if self._clip is not None and getattr(self, "_upper_embs", None):
            try:
                crop_emb = self._clip.encode_image(crop_bgr)
                scores = list(self._clip.compute_similarity(crop_emb, self._upper_embs))

                # เฉพาะกรณีที่คนอยู่ในท่านอนราบ/ล้มลง จึงตรวจสอบเพิ่มเติมกับภาพทั้งตัวสำหรับกรณีถอดเสื้อ
                if is_lying and full_person_crop is not None and full_person_crop.size > 0:
                    full_emb = self._clip.encode_image(full_person_crop)
                    s_shirtless = float(self._clip.compute_similarity(full_emb, [self._upper_embs[0]])[0])
                    if s_shirtless >= 0.235 and s_shirtless > float(scores[0]):
                        scores[0] = s_shirtless

                best_idx = int(np.argmax(scores))
                best_key = UPPER_BODY_KEYS[best_idx]

                # หากคะแนนระหว่างดำกับเทาใกล้กันมาก ให้เพิ่มแท็กทั้งสองสี
                black_idx = UPPER_BODY_KEYS.index("black")
                gray_idx = UPPER_BODY_KEYS.index("gray")
                if abs(scores[black_idx] - scores[gray_idx]) < 0.02 and max(scores[black_idx], scores[gray_idx]) >= 0.22:
                    extra_tags.extend(["ดำ", "สีดำ", "เสื้อดำ", "เทา", "สีเทา", "เสื้อเทา", "black", "grey", "gray"])

                if scores[best_idx] >= 0.18:
                    return best_key, extra_tags
            except Exception:
                pass
        return _classify_clothing_color_hsv(crop_bgr), extra_tags

    def _classify_lower_body(self, crop_bgr: np.ndarray) -> tuple[str, list[str]]:
        if crop_bgr is None or crop_bgr.size == 0 or crop_bgr.shape[0] < 8 or crop_bgr.shape[1] < 8:
            return "multicolor", []
        extra_tags = []
        if self._clip is not None and getattr(self, "_lower_embs", None):
            try:
                crop_emb = self._clip.encode_image(crop_bgr)
                scores = list(self._clip.compute_similarity(crop_emb, self._lower_embs))
                best_idx = int(np.argmax(scores))
                best_key = LOWER_BODY_KEYS[best_idx]

                black_idx = LOWER_BODY_KEYS.index("black")
                gray_idx = LOWER_BODY_KEYS.index("gray")
                if abs(scores[black_idx] - scores[gray_idx]) < 0.02 and max(scores[black_idx], scores[gray_idx]) >= 0.22:
                    extra_tags.extend(["กางเกงดำ", "กางเกงเทา", "กางเกงสีดำ", "กางเกงสีเทา", "black pants", "grey pants"])

                if scores[best_idx] >= 0.18:
                    return best_key, extra_tags
            except Exception:
                pass
        return _classify_clothing_color_hsv(crop_bgr), extra_tags



    def index_video(
        self,
        video_path: str,
        video_id: Optional[str] = None,
        video_title: Optional[str] = None,
        step_seconds: float = 2.5,
        max_duration_seconds: Optional[float] = None,
        progress_callback: Optional[Callable[[float, str], None]] = None
    ) -> List[Dict[str, Any]]:
        """
        วิเคราะห์วิดีโอแบบแบ่งช่วงเวลา (Interval) และสร้างคำบรรยายเชิงความหมาย
        
        :param video_path: Path ไฟล์วิดีโอ
        :param video_id: รหัสอ้างอิงวิดีโอ (ถ้าไม่ระบุจะใช้ชื่อไฟล์)
        :param video_title: ชื่อหัวข้อวิดีโอ
        :param step_seconds: ความกว้างของแต่ละช่วงเวลา (วินาที, ค่าเริ่มต้น 2.5s)
        :param max_duration_seconds: ขีดจำกัดความยาวที่จะประมวลผล (None = ทั้งไฟล์)
        :param progress_callback: ฟังก์ชันรับสถานะความคืบหน้า callback(percent, message)
        """
        if not os.path.exists(video_path):
            raise FileNotFoundError(f"Video file does not exist: {video_path}")

        if video_id is None:
            video_id = os.path.splitext(os.path.basename(video_path))[0]

        if video_title is None:
            video_title = os.path.basename(video_path)

        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise ValueError(f"Cannot open video file: {video_path}")

        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        total_frames = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
        total_duration = total_frames / fps if fps > 0 else 0

        target_duration = total_duration
        if max_duration_seconds and max_duration_seconds > 0:
            target_duration = min(total_duration, float(max_duration_seconds))

        yolo = self._get_yolo()
        clip = self._get_clip()
        segments: List[Dict[str, Any]] = []

        current_sec = 0.0
        segment_idx = 0

        while current_sec < target_duration:
            next_sec = min(current_sec + step_seconds, target_duration)
            cap.set(cv2.CAP_PROP_POS_MSEC, current_sec * 1000.0)
            ret, frame = cap.read()

            if not ret or frame is None:
                current_sec = next_sec
                continue

            h, w = frame.shape[:2]

            # Multimodal CLIP 512-dim Embedding & Zero-Shot Concepts
            embedding = None
            clip_detected_tags = []
            if clip is not None:
                try:
                    embedding = clip.encode_image(frame)
                    if self._concept_embs:
                        concept_scores = clip.compute_similarity(embedding, self._concept_embs)
                        for (th_tag, en_tag), score in zip(ZERO_SHOT_CONCEPTS, concept_scores):
                            if score >= 0.25:
                                clip_detected_tags.append(th_tag)
                                clip_detected_tags.append(en_tag)
                except Exception as e:
                    logger.warning(f"CLIP embedding failed for frame: {e}")

            # รันการตรวจจับมนุษย์และโครงร่างร่างกาย (Pose Estimation)
            results = yolo(frame, verbose=False)[0]
            boxes = results.boxes
            keypoints = getattr(results, "keypoints", None)

            # คัดกรองกล่องตรวจจับที่ซ้ำซ้อน (NMS / Containment Suppression)
            valid_boxes = []
            if boxes is not None:
                for box in boxes:
                    xyxy = box.xyxy[0].cpu().numpy().astype(int)
                    x1, y1, x2, y2 = max(0, xyxy[0]), max(0, xyxy[1]), min(w, xyxy[2]), min(h, xyxy[3])
                    bw, bh = x2 - x1, y2 - y1
                    if bw < 10 or bh < 15:
                        continue
                    box_area = bw * bh
                    is_dup = False
                    for ex in valid_boxes:
                        ix1, iy1 = max(x1, ex["x1"]), max(y1, ex["y1"])
                        ix2, iy2 = min(x2, ex["x2"]), min(y2, ex["y2"])
                        iw, ih = max(0, ix2 - ix1), max(0, iy2 - iy1)
                        iarea = iw * ih
                        if iarea > 0:
                            containment = iarea / min(box_area, ex["area"])
                            if containment > 0.65:
                                is_dup = True
                                break
                    if not is_dup:
                        valid_boxes.append({
                            "x1": x1, "y1": y1, "x2": x2, "y2": y2,
                            "bw": bw, "bh": bh, "area": box_area, "box": box
                        })


            people_count = len(valid_boxes)
            people_descriptions = []
            segment_tags = set(clip_detected_tags)

            # บันทึกภาพ Snapshot ตัวแทนของช่วงเวลานี้
            thumb_filename = f"thumb_sem_{video_id}_{segment_idx:04d}.jpg"
            thumb_disk_path = os.path.join(self.output_thumb_dir, thumb_filename)
            thumb_web_url = f"/api/incidents/thumbnail/semantic/{thumb_filename}"

            # วาดกรอบสี่เหลี่ยมระบุบุคคลบน Thumbnail เพื่อให้ค้นหาเห็นชัดเจน
            annotated_frame = frame.copy()

            if people_count > 0:
                segment_tags.add(f"{people_count} คน")
                segment_tags.add(f"{people_count} person" if people_count == 1 else f"{people_count} people")
                if people_count >= 2:
                    segment_tags.add("กลุ่มคน")
                    segment_tags.add("group")

                for p_idx, p_data in enumerate(valid_boxes):
                    x1, y1, x2, y2 = p_data["x1"], p_data["y1"], p_data["x2"], p_data["y2"]
                    bw, bh = p_data["bw"], p_data["bh"]
                    aspect_ratio = bw / max(bh, 1)

                    # วาด Bounding Box บนภาพ
                    cv2.rectangle(annotated_frame, (x1, y1), (x2, y2), (0, 0, 240), 2)
                    cv2.putText(
                        annotated_frame,
                        f"P{p_idx+1}",
                        (x1, max(y1 - 6, 12)),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.5,
                        (0, 255, 255),
                        1,
                        cv2.LINE_AA
                    )

                    person_crop = frame[y1:y2, x1:x2]
                    is_lying = aspect_ratio > 1.2

                    if is_lying:
                        posture = "นอนราบ/ล้มลง"
                        segment_tags.add("ล้ม")
                        segment_tags.add("นอนราบ")
                        segment_tags.add("fallen")
                        # สำหรับคนนอนราบ สัดส่วนบน-ล่างจะอยู่ตามแนวนอน (แกน X)
                        crop_top = frame[y1:y2, x1:x1 + int(bw * 0.55)]
                        crop_bot = frame[y1:y2, x1 + int(bw * 0.45):x2]
                    else:
                        posture = "ยืน/เดิน"
                        segment_tags.add("ยืน")
                        segment_tags.add("เดิน")
                        top_y1 = int(y1 + bh * 0.15)
                        top_y2 = int(y1 + bh * 0.55)
                        crop_top = frame[top_y1:top_y2, x1:x2]

                        bot_y1 = int(y1 + bh * 0.55)
                        bot_y2 = int(y1 + bh * 0.95)
                        crop_bot = frame[bot_y1:bot_y2, x1:x2]

                    color_top_key, extra_top_tags = self._classify_upper_body(crop_top, is_lying=is_lying, full_person_crop=person_crop)
                    color_bot_key, extra_bot_tags = self._classify_lower_body(crop_bot)

                    color_top_info = COLOR_MAP.get(color_top_key, ("หลากสี", ["เสื้อ"]))
                    color_bot_info = COLOR_MAP.get(color_bot_key, ("หลากสี", ["กางเกง"]))

                    # รวบรวม Tags สำหรับการสืบค้น
                    for t in color_top_info[1]:
                        segment_tags.add(t)
                        if not t.startswith("เสื้อ") and not t.startswith("กางเกง") and color_top_key != "shirtless":
                            segment_tags.add(f"เสื้อ{t}")
                    for t in extra_top_tags:
                        segment_tags.add(t)

                    for t in color_bot_info[1]:
                        segment_tags.add(t)
                        if not t.startswith("เสื้อ") and not t.startswith("กางเกง"):
                            segment_tags.add(f"กางเกง{t}")
                    for t in extra_bot_tags:
                        segment_tags.add(t)

                    if color_top_key == "shirtless":
                        top_desc = color_top_info[0]
                    else:
                        top_desc = f"เสื้อ{color_top_info[0]}"

                    p_desc = f"คนที่ {p_idx+1}: {top_desc} กางเกง{color_bot_info[0]} ({posture})"
                    people_descriptions.append(p_desc)

                summary_text = (
                    f"ตรวจพบบุคคล {people_count} คน: " + ", ".join(people_descriptions)
                )
            else:
                summary_text = "ไม่พบบุคคลในช่วงเวลานี้ (ฉากว่าง)"
                segment_tags.add("ไม่มีคน")
                segment_tags.add("ฉากว่าง")
                segment_tags.add("empty")

            # บันทึกภาพลงดิสก์
            cv2.imwrite(thumb_disk_path, annotated_frame, [cv2.IMWRITE_JPEG_QUALITY, 80])

            time_start_str = _format_time_label(current_sec)
            time_end_str = _format_time_label(next_sec)
            label = f"{time_start_str} - {time_end_str}"

            seg_doc = {
                "video_id": str(video_id),
                "video_path": str(video_path),
                "video_title": str(video_title),
                "segment_index": segment_idx,
                "start_sec": round(current_sec, 2),
                "end_sec": round(next_sec, 2),
                "timestamp_label": label,
                "thumbnail_url": thumb_web_url,
                "thumbnail_path": thumb_disk_path,
                "description": summary_text,
                "tags": sorted(list(segment_tags)),
                "people_count": people_count,
                "embedding": embedding,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            segments.append(seg_doc)

            segment_idx += 1
            current_sec = next_sec

            if progress_callback and target_duration > 0:
                pct = min(round((current_sec / target_duration) * 100, 1), 100.0)
                progress_callback(pct, f"กำลังวิเคราะห์ช่วงเวลา {label} (พบ {people_count} คน)...")

        cap.release()
        logger.info(f"[INDEXER] Indexed video {video_id}: Total {len(segments)} semantic segments created.")
        return segments


# Aliases for backward/flexible compatibility
SemanticVideoIndexer = VideoSemanticIndexer
semantic_indexer = VideoSemanticIndexer
