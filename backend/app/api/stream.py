from fastapi import APIRouter, Query, HTTPException, UploadFile, File, Form, BackgroundTasks
from fastapi.responses import StreamingResponse
import cv2
import numpy as np
import os, sys, time, uuid, glob, aiofiles, logging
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
    
    yolo_candidates = ["yolo11x-pose.pt", "yolo11m-pose.pt", "yolo11s-pose.pt", "yolo11n-pose.pt"]
    yolo_path = os.path.join(AI_ENGINE_DIR, "models", "yolo11x-pose.pt")
    for cand in yolo_candidates:
        candidate_path = os.path.join(AI_ENGINE_DIR, "models", cand)
        if os.path.exists(candidate_path):
            yolo_path = candidate_path
            break
    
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

async def generate_video_stream(video_path: str, model_path: str = None, threshold: float = 0.5):
    engine = get_engine(model_path, threshold)
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        logger.error(f"Cannot open video for stream: {video_path}")
        return

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    if fps <= 0 or fps > 60:
        fps = 30.0
    frame_delay = 1.0 / fps

    engine.reset_state()
    start_wall_time = time.monotonic()
    frame_count = 0

    try:
        while cap.isOpened():
            ret, frame = cap.read()
            if not ret:
                break

            frame_count += 1
            target_time = start_wall_time + (frame_count * frame_delay)

            # Preserve HD resolution (1280px) so YOLO easily detects small and shirtless people in high detail
            h, w = frame.shape[:2]
            if w > 1280:
                scale = 1280.0 / w
                proc_frame = cv2.resize(frame, (1280, int(h * scale)), interpolation=cv2.INTER_AREA)
            else:
                proc_frame = frame

            fight_events = engine.process_frame(proc_frame)
            annotated = engine.annotate_frame(proc_frame, fight_events)

            _, buffer = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 75])
            frame_bytes = buffer.tobytes()

            yield (b"--frame\r\n"
                   b"Content-Type: image/jpeg\r\n\r\n" + frame_bytes + b"\r\n")

            # Monotonic clock pacing (guarantees buttery-smooth playback without rubberbanding)
            now = time.monotonic()
            sleep_time = target_time - now
            if sleep_time > 0:
                await asyncio.sleep(sleep_time)
            elif sleep_time < -0.3:
                # If backend fell behind by >300ms, re-anchor clock to prevent fast-forward jump
                start_wall_time = time.monotonic() - (frame_count * frame_delay)
                await asyncio.sleep(0.001)
            else:
                await asyncio.sleep(0.001)
    finally:
        cap.release()


@router.get("/video")
async def stream_video(video_path: str = Query(...), model_id: str = Query(None), threshold: float = Query(0.5)):
    # C-02 Security Fix: ป้องกัน Path Traversal — ตรวจสอบว่า path อยู่ภายใน UPLOADS_DIR เท่านั้น
    uploads_dir = os.path.abspath(settings.UPLOADS_DIR)
    resolved_path = os.path.abspath(video_path)
    if not resolved_path.startswith(uploads_dir + os.sep) and resolved_path != uploads_dir:
        raise HTTPException(status_code=403, detail="Access denied: path outside allowed directory")
    if not os.path.exists(resolved_path):
        raise HTTPException(status_code=404, detail="Video file not found")

    model_path = None
    if model_id:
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

