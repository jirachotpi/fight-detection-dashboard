import sys

def _get_int_max_str_digits() -> int:
    return 4300

def _set_int_max_str_digits(maxdigits: int) -> None:
    pass

if not hasattr(sys, 'get_int_max_str_digits'):
    sys.get_int_max_str_digits = _get_int_max_str_digits

if not hasattr(sys, 'set_int_max_str_digits'):
    sys.set_int_max_str_digits = _set_int_max_str_digits

from fastapi import APIRouter, Query, HTTPException, UploadFile, File, Form, BackgroundTasks
from fastapi.responses import StreamingResponse
import cv2
import numpy as np
import os, time, uuid, glob, aiofiles, logging
import torch
from app.core.config import settings

logger = logging.getLogger(__name__)
router = APIRouter()

# Add ai_engine to sys.path
AI_ENGINE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "ai_engine"))
if AI_ENGINE_DIR not in sys.path:
    sys.path.insert(0, AI_ENGINE_DIR)

_engine_instance = None


def get_engine(model_path: str = None, threshold: float = 0.5):
    global _engine_instance
    if model_path is None:
        model_path = os.path.join(AI_ENGINE_DIR, "models", "fight_detection_final_BiGRU_leatest.keras")
    elif not os.path.isabs(model_path) and not os.path.exists(model_path):
        alt_path = os.path.join(AI_ENGINE_DIR, "models", os.path.basename(model_path))
        if os.path.exists(alt_path):
            model_path = alt_path
    
    yolo_path = os.path.join(AI_ENGINE_DIR, "models", "yolo11n-pose.pt")
    
    if _engine_instance is None or getattr(_engine_instance, "model_path", None) != model_path:
        from detector import FightDetectionEngine
        _engine_instance = FightDetectionEngine(
            camera_id="live_stream",
            model_path=model_path,
            yolo_model_path=yolo_path,
            conf_threshold=threshold,
            api_url="",
            api_key=""
        )
    else:
        _engine_instance.conf_threshold = threshold
    return _engine_instance




import asyncio

def _process_and_encode_frame(engine, frame: np.ndarray, is_yolo_only: bool = False) -> bytes:
    """ประมวลผล AI และย่อภาพเพื่อการสตรีมแบบความเร็วสูงพิเศษ (Ultra-Fast 60+ FPS Stream)"""
    # ย่อขนาดภาพให้เหมาะสมกับการสตรีมหน้าเว็บ (กว้างสูงสุด 800px) ทำให้ประมวลผลได้เร็วระดับ 60-80 FPS
    h, w = frame.shape[:2]
    if w > 800:
        new_w = 800
        new_h = int(h * (800 / w))
        process_frame = cv2.resize(frame, (new_w, new_h), interpolation=cv2.INTER_LINEAR)
    else:
        process_frame = frame

    if is_yolo_only:
        with torch.inference_mode():
            results = engine.yolo.track(process_frame, tracker="bytetrack.yaml", persist=True, verbose=False, imgsz=480)[0]
        annotated = results.plot() if results is not None else process_frame.copy()
    else:
        fight_events = engine.process_frame(process_frame)
        annotated = engine.annotate_frame(process_frame, fight_events)

    # บีบอัด Turbo JPEG คุณภาพ 65 (ขนาดเล็กมาก ~18KB ส่งข้อมูลลื่นไหลสูงสุด)
    _, buffer = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 65, cv2.IMWRITE_JPEG_OPTIMIZE, 0])
    return buffer.tobytes()


async def generate_video_stream(video_path: str, model_path: str = None, threshold: float = 0.5):
    is_yolo_only = (model_path == "yolo_only" or model_path == "none")
    if is_yolo_only:
        model_path = os.path.join(AI_ENGINE_DIR, "models", "fight_detection_final_BiGRU_leatest.keras")
    elif model_path is None or "v3" in str(model_path):
        model_path = os.path.join(AI_ENGINE_DIR, "models", "fight_detection_final_BiGRU_leatest.keras")

    engine = get_engine(model_path, threshold)
    engine.reset_state()

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        logger.error(f"Cannot open video for stream: {video_path}")
        return

    video_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    if video_fps <= 0 or video_fps > 120:
        video_fps = 30.0
    frame_interval = 1.0 / video_fps

    stream_start_time = time.time()
    current_frame_idx = 0

    try:
        while cap.isOpened():
            loop_t0 = time.time()
            ret, frame = cap.read()
            if not ret:
                break
            current_frame_idx += 1

            # 1. รัน AI และ JPEG Encoding แยก Thread ไม่บล็อก Event Loop
            frame_bytes = await asyncio.to_thread(_process_and_encode_frame, engine, frame, is_yolo_only)

            yield (b"--frame\r\n"
                   b"Content-Type: image/jpeg\r\n\r\n" + frame_bytes + b"\r\n")

            # 2. Wall-clock Real-time Sync: ซิงก์เวลากับเวลาจริงของวิดีโอ (เล่นที่ 1.0x Speed เป๊ะ ไม่สโลว์โมชัน)
            elapsed_total = time.time() - stream_start_time
            expected_frame_idx = int(elapsed_total * video_fps)

            # ถ้า AI ทำงานช้ากว่าเวลาจริง ให้ข้ามเฟรม (Drop Frame) เพื่อรักษาความเร็ว 1.0x Real-time
            if expected_frame_idx > current_frame_idx:
                frames_to_skip = min(expected_frame_idx - current_frame_idx, 4)
                for _ in range(frames_to_skip):
                    if not cap.grab():
                        break
                current_frame_idx += frames_to_skip

            # 3. คำนวณเวลารอสำหรับเฟรมถัดไปให้ตรงกับความเร็วปกติ
            proc_time = time.time() - loop_t0
            sleep_time = max(0.001, frame_interval - proc_time)
            await asyncio.sleep(sleep_time)
    finally:
        cap.release()


@router.get("/video")
async def stream_video(video_path: str = Query(...), model_id: str = Query(None), threshold: float = Query(0.5)):
    clean_path = video_path.strip().replace("\\", "/")
    filename = os.path.basename(clean_path)
    
    # Always resolve target file securely inside UPLOADS_DIR
    resolved_path = os.path.abspath(os.path.join(settings.UPLOADS_DIR, filename))
    uploads_dir = os.path.abspath(settings.UPLOADS_DIR)

    # C-02 Security Fix: ป้องกัน Path Traversal — ตรวจสอบว่า path อยู่ภายใน UPLOADS_DIR เท่านั้น
    if not resolved_path.startswith(uploads_dir + os.sep) and resolved_path != uploads_dir:
        raise HTTPException(status_code=403, detail="Access denied: path outside allowed directory")
    if not os.path.exists(resolved_path):
        logger.error(f"Stream video not found: {resolved_path} (from video_path: {video_path})")
        raise HTTPException(status_code=404, detail="Video file not found")

    model_path = None
    if model_id == "yolo_only" or model_id == "none":
        model_path = "yolo_only"
    elif model_id:
        from app.core.database import get_db
        from bson import ObjectId
        db = get_db()
        query = {"_id": model_id}
        if ObjectId.is_valid(model_id):
            query = {"$or": [{"_id": ObjectId(model_id)}, {"_id": model_id}]}
        model_doc = await db.ai_models.find_one(query)
        if model_doc and model_doc.get("filename"):
            possible_paths = [
                os.path.join(AI_ENGINE_DIR, "models", model_doc["filename"]),
                os.path.join("models", model_doc["filename"])
            ]
            for p in possible_paths:
                if os.path.exists(p):
                    model_path = p
                    break

    return StreamingResponse(
        generate_video_stream(resolved_path, model_path, threshold),
        media_type="multipart/x-mixed-replace; boundary=frame"
    )


# H-04 Fix: ลบไฟล์ temp ที่เก่ากว่า 1 ชั่วโมง
def cleanup_old_temp_files():
    """ลบไฟล์ stream_* ที่อยู่ใน UPLOADS_DIR นานกว่า 1 ชั่วโมง"""
    uploads_dir = settings.UPLOADS_DIR
    if not os.path.exists(uploads_dir):
        return
    cutoff = time.time() - 3600  # 1 ชั่วโมง
    for f in glob.glob(os.path.join(uploads_dir, "stream_*")):
        try:
            if os.path.getmtime(f) < cutoff:
                os.remove(f)
                logger.info(f"Cleaned up temp file: {f}")
        except OSError:
            pass


@router.post("/upload")
async def upload_temp_video(
    file: UploadFile = File(...),
    background_tasks: BackgroundTasks = BackgroundTasks()
):
    os.makedirs(settings.UPLOADS_DIR, exist_ok=True)
    file_ext = os.path.splitext(file.filename or "video.mp4")[1]
    temp_path = os.path.join(settings.UPLOADS_DIR, f"stream_{uuid.uuid4().hex}{file_ext}")
    async with aiofiles.open(temp_path, "wb") as f:
        while chunk := await file.read(1024 * 1024):
            await f.write(chunk)

    # H-04 Fix: ลบไฟล์ temp เก่าทุกครั้งที่อัปโหลดไฟล์ใหม่
    background_tasks.add_task(cleanup_old_temp_files)

    return {"video_path": temp_path}

