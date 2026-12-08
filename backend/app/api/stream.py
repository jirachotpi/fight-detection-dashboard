import sys

def _get_int_max_str_digits() -> int:
    return 4300

def _set_int_max_str_digits(maxdigits: int) -> None:
    pass

if not hasattr(sys, 'get_int_max_str_digits'):
    sys.get_int_max_str_digits = _get_int_max_str_digits

if not hasattr(sys, 'set_int_max_str_digits'):
    sys.set_int_max_str_digits = _set_int_max_str_digits

from fastapi import APIRouter, Query, HTTPException, UploadFile, File, Form, BackgroundTasks, Request, Depends
from fastapi.responses import StreamingResponse
import cv2
import numpy as np
import os, time, uuid, glob, aiofiles, logging, asyncio, base64
import torch
from app.core.config import settings
from app.core.uploads import ALLOWED_VIDEO_EXTS, save_upload_with_limit
from app.core.clips import CLIP_PRE_SECONDS, ClipCollector, write_clip
from app.api.auth import get_current_user
# Every route in this router also requires login (set in main.py via include_router).

logger = logging.getLogger(__name__)
router = APIRouter()

# Add ai_engine to sys.path
AI_ENGINE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "ai_engine"))
if AI_ENGINE_DIR not in sys.path:
    sys.path.insert(0, AI_ENGINE_DIR)

DEFAULT_MODEL_FILE = "fight_detection_final_BiGRU_BEST_NOW2_gpu.pt"

# One engine per stream/session. An engine holds the YOLO tracker state and the
# per-pair histories, so two cameras must never share one (they would mix track IDs
# and every new stream's reset_state() would wipe the other stream's history).
_engines_cache: dict[tuple[str, str], object] = {}
_engine_last_used: dict[tuple[str, str], float] = {}
_ENGINE_IDLE_SECONDS = 300


def get_engine(model_path: str = None, threshold: float = 0.5, session_key: str = "shared"):
    if model_path is None:
        model_path = os.path.join(AI_ENGINE_DIR, "models", DEFAULT_MODEL_FILE)
    elif not os.path.isabs(model_path) and not os.path.exists(model_path):
        alt_path = os.path.join(AI_ENGINE_DIR, "models", os.path.basename(model_path))
        if os.path.exists(alt_path):
            model_path = alt_path
    
    yolo_path = os.path.join(AI_ENGINE_DIR, "models", "yolo11n-pose.pt")
    
    _evict_idle_engines()
    key = (session_key, model_path)
    if key not in _engines_cache:
        from detector import FightDetectionEngine
        engine = FightDetectionEngine(
            camera_id=f"live_stream:{session_key}",
            model_path=model_path,
            yolo_model_path=yolo_path,
            conf_threshold=threshold,
            api_url="",
            api_key=""
        )
        # Pre-warm AIทันที เพื่อให้เฟรมแรกส่งถึงหน้าเว็บได้ในเสี้ยววินาที (Instant First Frame)
        try:
            dummy_frame = np.zeros((480, 480, 3), dtype=np.uint8)
            engine.yolo.track(dummy_frame, tracker="bytetrack.yaml", persist=True, verbose=False)
            if hasattr(engine, "fight_model") and engine.fight_model is not None:
                if getattr(engine, "is_bigru_gpu", False):
                    with torch.inference_mode():
                        engine.fight_model(torch.zeros((1, 64, 9), dtype=torch.float32, device=engine.device))
                elif getattr(engine, "is_pytorch", False):
                    with torch.inference_mode():
                        engine.fight_model(torch.zeros((1, 24, 57), dtype=torch.float32, device=engine.device))
                else:
                    engine.fight_model(np.zeros((1, 64, 9), dtype=np.float32), training=False)
        except Exception as e:
            logger.warning(f"Engine warmup notice: {e}")
            
        _engines_cache[key] = engine
        
    _engine_last_used[key] = time.time()
    inst = _engines_cache[key]
    inst.conf_threshold = threshold
    return inst


def release_engines(session_key: str):
    """Drop the engines of a finished stream so their GPU memory is freed."""
    for key in [k for k in _engines_cache if k[0] == session_key]:
        _engines_cache.pop(key, None)
        _engine_last_used.pop(key, None)


def _evict_idle_engines():
    """Browser-camera sessions have no 'end' call, so free them after a few idle minutes."""
    cutoff = time.time() - _ENGINE_IDLE_SECONDS
    for key, last in list(_engine_last_used.items()):
        if key[0].startswith("browser:") and last < cutoff:
            _engines_cache.pop(key, None)
            _engine_last_used.pop(key, None)


async def _resolve_model_path(model_id: str = None) -> str:
    """Model file for a model_id from the registry; without one, the active model."""
    from app.core.database import get_db
    from bson import ObjectId
    db = get_db()
    model_doc = None
    if db is not None:
        if model_id:
            query = {"_id": model_id}
            if ObjectId.is_valid(model_id):
                query = {"$or": [{"_id": ObjectId(model_id)}, {"_id": model_id}]}
            model_doc = await db.ai_models.find_one(query)
        else:
            model_doc = await db.ai_models.find_one({"is_active": True})
    if model_doc and model_doc.get("filename"):
        for p in (os.path.join(AI_ENGINE_DIR, "models", model_doc["filename"]),
                  os.path.join("models", model_doc["filename"])):
            if os.path.exists(p):
                return p
    return os.path.join(AI_ENGINE_DIR, "models", DEFAULT_MODEL_FILE)




import asyncio

from collections import deque
import asyncio


async def _record_stream_incident(
    fight_events: list[dict],
    annotated_frame: np.ndarray,
    video_name: str,
    camera_info: dict = None,
    buffered_frames=None,
    fps: float = 30.0,
    cancel_event: asyncio.Event = None
):
    # buffered_frames: a list of frames, or a ClipCollector that is still recording
    # the seconds after the alert (the clip is written once it is complete).
    """บันทึกภาพ Snapshot, วิดีโอคลิปสั้นช่วงเกิดเหตุ, และ Incident ลง MongoDB พร้อมกระจายแจ้งเตือน Real-Time ผ่าน WebSocket"""
    try:
        if cancel_event and cancel_event.is_set():
            logger.info("[ALERT SUPPRESSED] Stream cancelled before incident processing.")
            return
        from app.core.database import get_db
        from app.api.websocket import notify_fight_event
        from app.core.redis import get_redis
        from app.services.alert_service import send_fight_alert_email
        from datetime import datetime, timezone
        import json

        db = get_db()
        os.makedirs(settings.THUMBNAILS_DIR, exist_ok=True)
        os.makedirs(settings.CLIPS_DIR, exist_ok=True)

        max_conf = max(e.get("confidence", 0.0) for e in fight_events) if fight_events else 0.5
        all_tracks = []
        for e in fight_events:
            all_tracks.extend(e.get("track_ids", []))
        all_tracks = list(set(all_tracks))
        model_used = fight_events[0].get("model_used", "BiGRU Fight Detection") if fight_events else "BiGRU"

        # 1. บันทึกภาพ Snapshot คมชัด
        snapshot_filename = f"thumb_fight_{uuid.uuid4().hex[:12]}.jpg"
        snapshot_disk_path = os.path.join(settings.THUMBNAILS_DIR, snapshot_filename)
        cv2.imwrite(snapshot_disk_path, annotated_frame, [cv2.IMWRITE_JPEG_QUALITY, 85])

        # 2. Evidence clip: frames before the alert + (with a ClipCollector) frames after it,
        #    encoded as H.264 so the browser can play it.
        collector = buffered_frames if isinstance(buffered_frames, ClipCollector) else None
        n_frames = len(collector.frames) if collector else len(buffered_frames or [])
        clip_filename = None
        clip_rel_path = None
        clip_duration = 3.0
        if n_frames > 5:
            clip_filename = f"incident_{uuid.uuid4().hex[:12]}.mp4"
            clip_disk_path = os.path.join(settings.CLIPS_DIR, clip_filename)
            clip_rel_path = f"/clips/{clip_filename}"
            clip_duration = collector.expected_seconds if collector else round(n_frames / max(fps, 1.0), 1)

            async def _write_clip_when_ready():
                try:
                    if collector:
                        try:
                            await asyncio.wait_for(collector.done.wait(), timeout=clip_duration + 60)
                        except asyncio.TimeoutError:
                            pass
                        frames = list(collector.frames)
                    else:
                        frames = list(buffered_frames)
                    codec = await asyncio.to_thread(write_clip, frames, clip_disk_path, fps)
                    logger.info(f"[CLIP] {clip_filename}: {len(frames)} frames, {codec}")
                except Exception as ce:
                    logger.error(f"Error writing incident video clip: {ce}")

            asyncio.create_task(_write_clip_when_ready())

        # 3. บันทึกข้อมูลเหตุการณ์ลง MongoDB
        now_iso = datetime.now(timezone.utc)
        cam_id = camera_info.get("camera_id") if camera_info else None
        cam_name = camera_info.get("camera_name") if camera_info else f"วิดีโอทดสอบ ({video_name[:25]})"
        loc = camera_info.get("location") if (camera_info and camera_info.get("location")) else "เครื่องเล่นทดสอบวิดีโอสด"
        src_type = "camera" if (camera_info and camera_info.get("camera_id")) else "test"

        incident_doc = {
            "camera_id": cam_id,
            "camera_name": cam_name,
            "location": loc,
            "confidence": round(float(max_conf), 4),
            "track_ids": all_tracks,
            "thumbnail_path": f"thumbnails/{snapshot_filename}",
            "clip_path": clip_rel_path,
            "model_used": model_used,
            "alert_sent": False,
            "reviewed": False,
            "reviewed_by": None,
            "review_note": None,
            "timestamp": now_iso,
            "duration_seconds": clip_duration,
            "source_type": src_type
        }
        insert_res = await db.incidents.insert_one(incident_doc)
        incident_id_str = str(insert_res.inserted_id)

        # บันทึก Notification
        await db.notifications.insert_one({
            "incident_id": insert_res.inserted_id,
            "camera_name": incident_doc["camera_name"],
            "location": incident_doc["location"],
            "confidence": incident_doc["confidence"],
            "read_by": [],
            "timestamp": now_iso
        })

        # 4. กระจายสัญญาณแจ้งเตือน WebSocket Real-time
        ws_event = {
            "type": "fight_detected",
            "is_test_stream": True,
            "incident_id": incident_id_str,
            "camera_name": incident_doc["camera_name"],
            "location": incident_doc["location"],
            "confidence": incident_doc["confidence"],
            "thumbnail_url": f"/api/incidents/thumbnail/{snapshot_filename}",
            "clip_url": clip_rel_path,
            "track_ids": all_tracks,
            "timestamp": now_iso.isoformat()
        }
        if cancel_event and cancel_event.is_set():
            logger.info("[ALERT SUPPRESSED] Stream was stopped/paused before WebSocket notification.")
            return
        await notify_fight_event(ws_event)

        # 5. ส่ง Email แจ้งเตือนอัตโนมัติแบบ Asynchronous (ไม่บล็อก Stream FPS)
        alert_data = {
            "id": incident_id_str,
            "camera_name": incident_doc["camera_name"],
            "location": incident_doc["location"],
            "confidence": incident_doc["confidence"],
            "timestamp": now_iso.strftime("%Y-%m-%d %H:%M:%S UTC")
        }

        async def _send_stream_email(inc_id, adata, thumb_path):
            try:
                thumb_bytes = None
                if os.path.exists(thumb_path):
                    async with aiofiles.open(thumb_path, "rb") as f:
                        thumb_bytes = await f.read()
                success = await send_fight_alert_email(adata, thumb_bytes)
                if success:
                    await db.incidents.update_one(
                        {"_id": inc_id},
                        {"$set": {"alert_sent": True}}
                    )
                    logger.info(f"[EMAIL] Alert email dispatched successfully for incident {inc_id}")
            except Exception as mail_err:
                logger.error(f"[EMAIL] Failed to send stream alert email: {mail_err}")

        asyncio.create_task(_send_stream_email(insert_res.inserted_id, alert_data, snapshot_disk_path))

        logger.info(f"[INCIDENT] Auto-captured Fight Snapshot & Clip: {snapshot_filename} (Clip: {clip_filename}, Conf: {max_conf*100:.1f}%)")
    except Exception as e:
        logger.error(f"Error recording stream incident: {e}")


def _process_and_encode_frame(engine, frame: np.ndarray, is_yolo_only: bool = False) -> tuple[bytes, list[dict], np.ndarray]:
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
        results = engine.yolo.track(process_frame, tracker="bytetrack.yaml", persist=True, verbose=False)[0]
        annotated = engine.annotate_frame(process_frame, [], results)
        fight_events = []
    else:
        fight_events = engine.process_frame(process_frame)
        annotated = engine.annotate_frame(process_frame, fight_events)

    _, buffer = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 70, cv2.IMWRITE_JPEG_OPTIMIZE, 0])
    return buffer.tobytes(), fight_events, annotated


def _generate_offline_frame(reason: str = "CAMERA OFFLINE") -> bytes:
    """สร้างภาพ Placeholder สีเข้มพร้อมข้อความแจ้งเตือนเมื่อกล้องหรือสัญญาณภาพขัดข้อง"""
    img = np.zeros((360, 640, 3), dtype=np.uint8)
    img[:] = (20, 24, 33)  # Dark slate background
    cv2.rectangle(img, (10, 10), (630, 350), (45, 50, 70), 1)
    cv2.putText(img, "SIGNAL LOST / OFFLINE", (140, 160), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 220), 2)
    display_reason = (reason[:50] + "...") if len(reason) > 50 else reason
    cv2.putText(img, display_reason, (80, 210), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (170, 175, 185), 1)
    _, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 80])
    return buf.tobytes()


_active_stream_cancellations: dict[str, asyncio.Event] = {}
_stream_last_frame_pos: dict[str, int] = {}
_stopped_session_ids: set[str] = set()


@router.post("/stop")
async def stop_stream(session_id: str = Query(None), video_path: str = Query(None), clear_pos: bool = Query(False)):
    """ยุติการสตรีมเฉพาะ session_id ที่ระบุ ป้องกันไม่ให้กระทบกับการทดสอบในแท็บอื่น"""
    cancelled_count = 0
    if session_id:
        _stopped_session_ids.add(session_id)
        if session_id in _active_stream_cancellations:
            _active_stream_cancellations[session_id].set()
            _active_stream_cancellations.pop(session_id, None)
            cancelled_count += 1
            logger.info(f"[STOP] Stopped specific stream session: {session_id} (clear_pos={clear_pos})")
        else:
            logger.info(f"[STOP] Registered stop for session: {session_id}")
    else:
        for sid, ev in list(_active_stream_cancellations.items()):
            ev.set()
            _stopped_session_ids.add(sid)
            cancelled_count += 1
        _active_stream_cancellations.clear()
        logger.info(f"[STOP] Stopped all active stream sessions ({cancelled_count} sessions)")

    if clear_pos and video_path:
        clean_bn = os.path.basename(video_path.strip().replace("\\", "/"))
        _stream_last_frame_pos.pop(clean_bn, None)

    return {"status": "stopped", "cancelled_sessions": cancelled_count}


async def generate_video_stream(
    request: Request,
    video_path: str,
    model_path: str = None,
    threshold: float = 0.5,
    cancel_event: asyncio.Event = None,
    session_id: str = None,
    start_sec: float = 0.0,
    camera_info: dict = None
):
    is_yolo_only = (model_path == "yolo_only" or model_path == "none")
    if is_yolo_only or model_path is None:
        model_path = os.path.join(AI_ENGINE_DIR, "models", DEFAULT_MODEL_FILE)

    engine_key = f"stream:{session_id or uuid.uuid4().hex}"
    engine = await asyncio.to_thread(get_engine, model_path, threshold, engine_key)
    engine.reset_state()

    # ตรวจสอบว่าเป็นกล้อง Webcam ในเครื่องหรือไม่ (เช่น "0", "1", "webcam", "webcam:0")
    clean_str = str(video_path).strip().lower()
    is_webcam = False
    webcam_idx = 0
    if clean_str.isdigit():
        is_webcam = True
        webcam_idx = int(clean_str)
    elif clean_str.startswith("webcam") or clean_str.startswith("/dev/video"):
        is_webcam = True
        digits = "".join(ch for ch in clean_str if ch.isdigit())
        webcam_idx = int(digits) if digits else 0

    is_live = str(video_path).startswith(("rtsp://", "http://", "https://")) or is_webcam

    def _open_capture():
        if is_webcam:
            is_wsl = hasattr(os, "uname") and "microsoft" in getattr(os.uname(), "release", "").lower()
            if is_wsl:
                logger.error("[STREAM ERROR] Backend กำลังทำงานใน WSL2 (Linux VM) ซึ่ง Windows จะไม่แชร์กล้อง USB Webcam ให้ WSL โดยอัตโนมัติ กรุณารัน Backend บน Windows แท้โดยตรงผ่าน start.bat หรือ start_backend.bat เพื่อให้ OpenCV เชื่อมต่อ DirectShow กับกล้อง USB ได้")
            logger.info(f"[STREAM] Opening USB/Local Webcam Index {webcam_idx}...")
            if sys.platform == "win32":
                c = cv2.VideoCapture(webcam_idx, cv2.CAP_DSHOW)
                if not c.isOpened():
                    c = cv2.VideoCapture(webcam_idx, cv2.CAP_MSMF)
                if not c.isOpened():
                    logger.warning(f"[STREAM] DirectShow & MSMF failed for index {webcam_idx}, fallback to default...")
                    c = cv2.VideoCapture(webcam_idx)
                return c
            else:
                return cv2.VideoCapture(webcam_idx)
        elif str(video_path).startswith("rtsp://"):
            os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = "rtsp_transport;tcp|fflags;nobuffer|max_delay;500000"
            c = cv2.VideoCapture(video_path, cv2.CAP_FFMPEG)
            if c.isOpened():
                c.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            return c
        elif str(video_path).startswith(("http://", "https://")):
            c = cv2.VideoCapture(video_path)
            if c.isOpened():
                c.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            return c
        else:
            return cv2.VideoCapture(video_path)

    cap = await asyncio.to_thread(_open_capture)

    if not cap.isOpened():
        logger.error(f"Cannot open video for stream: {video_path}")
        err_msg = "USB WEBCAM OR RTSP OFFLINE" if is_live else f"UNABLE TO OPEN FILE: {os.path.basename(video_path)}"
        placeholder_bytes = _generate_offline_frame(err_msg)
        yield (b"--frame\r\n"
               b"Content-Type: image/jpeg\r\n\r\n" + placeholder_bytes + b"\r\n")
        await asyncio.sleep(2.0)
        return

    video_basename = os.path.basename(video_path) if not is_live else f"live_camera_{session_id or 'feed'}"

    # อ่าน FPS ดั้งเดิมของไฟล์วิดีโอ (ถ้าค่าเพี้ยน กำหนดเป็นมาตรฐาน 30 FPS)
    raw_fps = cap.get(cv2.CAP_PROP_FPS)
    if raw_fps is None or raw_fps < 15 or raw_fps > 60 or np.isnan(raw_fps):
        video_fps = 30.0
    else:
        video_fps = float(raw_fps)

    # คำนวณตำแหน่ง Frame ที่ต้องเล่นต่ออย่างแม่นยำ 100% (เฉพาะไฟล์วิดีโอบันทึก ไม่ข้ามสำหรับกล้องสด)
    if not is_live:
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 999999)
        target_frame = 0
        if start_sec > 0.0:
            target_frame = int(start_sec * video_fps)
        elif video_basename in _stream_last_frame_pos:
            target_frame = _stream_last_frame_pos[video_basename]

        if target_frame > 0:
            target_frame = min(target_frame, total_frames - 1)
            # 1. ข้ามไปยัง Keyframe ก่อนหน้าจุดเป้าหมาย
            cap.set(cv2.CAP_PROP_POS_FRAMES, target_frame)
            actual_pos = int(cap.get(cv2.CAP_PROP_POS_FRAMES))

            # 2. ป้องกันปัญหา Keyframe Snap ข้ามตอน: ถ้ากระโดดเลย target ให้ถอยกลับมาแล้วอ่านไล่ไปถึงเป้าหมายพอดี
            if actual_pos > target_frame:
                safe_rewind = max(0, target_frame - 60)
                cap.set(cv2.CAP_PROP_POS_FRAMES, safe_rewind)
                actual_pos = int(cap.get(cv2.CAP_PROP_POS_FRAMES))
                while actual_pos < target_frame:
                    cap.grab()
                    actual_pos += 1
            elif actual_pos < target_frame:
                while actual_pos < target_frame:
                    cap.grab()
                    actual_pos += 1

            logger.info(f"⏩ Resumed at EXACT Frame {target_frame}/{total_frames} ({target_frame / video_fps:.2f}s) for {video_basename}")

    frame_delay = 1.0 / video_fps
    last_incident_capture_time = 0.0
    
    # Frames before an alert, and clips that are still recording the seconds after one.
    frame_buffer = deque(maxlen=max(15, int(video_fps * CLIP_PRE_SECONDS)))
    open_clips: list[ClipCollector] = []

    try:
        while cap.isOpened():
            # ตรวจสอบว่ามีการสั่งยกเลิก/หยุด หรือผู้ใช้ตัดการเชื่อมต่อหรือไม่
            if (cancel_event and cancel_event.is_set()) or await request.is_disconnected():
                logger.info(f"Stream session {session_id} stopped. Current position: {_stream_last_frame_pos.get(video_basename, 0)} frames")
                break

            t0 = time.time()
            ret, frame = await asyncio.to_thread(cap.read)
            if not ret:
                if is_live:
                    # กล้องสดหรือ RTSP อาจมี Frame Drop เล็กน้อยจากสัญญาณเครือข่าย ให้ Retry สั้นๆ
                    retry_success = False
                    for _ in range(3):
                        await asyncio.sleep(0.04)
                        ret, frame = await asyncio.to_thread(cap.read)
                        if ret:
                            retry_success = True
                            break
                    if not retry_success:
                        logger.warning(f"[STREAM] Live camera connection lost: {video_basename}")
                        err_placeholder = _generate_offline_frame("CAMERA CONNECTION LOST / DISCONNECTED")
                        yield (b"--frame\r\n"
                               b"Content-Type: image/jpeg\r\n\r\n" + err_placeholder + b"\r\n")
                        break
                else:
                    # สิ้นสุดวิดีโอ ล้างตำแหน่งเพื่อเริ่มใหม่ในรอบถัดไป
                    _stream_last_frame_pos.pop(video_basename, None)
                    break

            # บันทึกตำแหน่ง Frame ล่าสุดของเซิร์ฟเวอร์แบบ Real-time
            _stream_last_frame_pos[video_basename] = int(cap.get(cv2.CAP_PROP_POS_FRAMES))

            # ตรวจสอบอีกครั้งก่อนรัน AI เผื่อมีคำสั่งหยุดเข้ามา
            if (cancel_event and cancel_event.is_set()) or await request.is_disconnected():
                break

            # 1. รัน AI และ JPEG Encoding แยก Thread ไม่บล็อก Event Loop
            frame_bytes, fight_events, annotated = await asyncio.to_thread(_process_and_encode_frame, engine, frame, is_yolo_only)
            frame_buffer.append(annotated)
            for clip in open_clips:
                clip.add(annotated)
            open_clips[:] = [c for c in open_clips if not c.done.is_set()]

            # ตรวจสอบอีกครั้งหลังจากรัน AI ก่อนจะบันทึกหรือส่งข้อมูล
            if (cancel_event and cancel_event.is_set()) or await request.is_disconnected():
                break

            # 2. เมื่อตรวจพบ Fight ที่ความมั่นใจถึงเกณฑ์ที่กำหนด (Threshold) บันทึก Snapshot และแจ้งเตือน (Debounce 5 วินาทีต่อเหตุการณ์)
            if fight_events and (t0 - last_incident_capture_time > 5.0):
                max_conf = max(e.get("confidence", 0.0) for e in fight_events)
                if max_conf >= threshold:
                    last_incident_capture_time = t0
                    clip = ClipCollector(frame_buffer, video_fps)
                    open_clips.append(clip)
                    asyncio.create_task(
                        _record_stream_incident(
                            fight_events,
                            annotated.copy(),
                            video_basename,
                            camera_info,
                            buffered_frames=clip,
                            fps=video_fps,
                            cancel_event=cancel_event
                        )
                    )

            yield (b"--frame\r\n"
                   b"Content-Type: image/jpeg\r\n\r\n" + frame_bytes + b"\r\n")

            # 3. ควบคุมความเร็วการเล่น
            if is_live:
                # สำหรับกล้องสด/Webcam ไม่ใส่ artificial delay ป้องกัน Frame Buffer สะสมกระตุก
                await asyncio.sleep(0.001)
            else:
                elapsed = time.time() - t0
                sleep_time = max(0.005, frame_delay - elapsed)
                await asyncio.sleep(sleep_time)
    finally:
        cap.release()
        for clip in open_clips:
            clip.finish()  # stream ended: write what was recorded
        release_engines(engine_key)
        if session_id and session_id in _active_stream_cancellations:
            _active_stream_cancellations.pop(session_id, None)


@router.get("/video")
async def stream_video(
    request: Request,
    video_path: str = Query(...),
    model_id: str = Query(None),
    threshold: float = Query(0.5),
    session_id: str = Query(None),
    start_sec: float = Query(0.0),
    current_user: dict = Depends(get_current_user)
):
    if session_id and session_id in _stopped_session_ids:
        logger.info(f"[STREAM] Rejected reconnection for stopped session: {session_id}")
        raise HTTPException(status_code=409, detail="Stream session has been stopped")

    clean_path = video_path.strip().replace("\\", "/")
    clean_lower = clean_path.lower()
    cam_info = None
    
    # A typed-in URL makes the server connect to any address it can reach
    # (other devices on the LAN, internal services). Only admins may do that;
    # everyone else opens cameras that an admin registered.
    if clean_lower.startswith(("rtsp://", "http://", "https://")) and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin required to open a camera URL directly")

    # 1. Direct Live Stream (RTSP, HTTP/HTTPS, or local webcam index)
    if clean_lower.startswith(("rtsp://", "http://", "https://")) or clean_path.isdigit() or clean_lower.startswith("webcam") or clean_lower.startswith("/dev/video"):
        resolved_path = clean_path
        if clean_path.isdigit() or clean_lower.startswith("webcam") or clean_lower.startswith("/dev/video"):
            cam_info = {
                "camera_id": "webcam",
                "camera_name": f"กล้องเว็บแคม USB (Webcam {clean_path})",
                "location": "จุดตรวจ USB ในเครื่อง"
            }
    else:
        # 2. Check if video_path is a registered Camera ID or Camera Name
        from app.core.database import get_db
        from bson import ObjectId
        db = get_db()
        cam = None
        if ObjectId.is_valid(clean_path):
            cam = await db.cameras.find_one({"_id": ObjectId(clean_path)})
        if not cam:
            cam = await db.cameras.find_one({"name": clean_path})
            
        if cam and cam.get("source_url"):
            resolved_path = cam["source_url"]
            cam_info = {
                "camera_id": str(cam["_id"]),
                "camera_name": cam.get("name", "กล้องวงจรปิด"),
                "location": cam.get("location", "")
            }
        else:
            # 3. Local uploaded video file inside UPLOADS_DIR
            filename = os.path.basename(clean_path)
            candidate = os.path.abspath(os.path.join(settings.UPLOADS_DIR, filename))
            uploads_dir = os.path.abspath(settings.UPLOADS_DIR)
            if not candidate.startswith(uploads_dir + os.sep) and candidate != uploads_dir:
                raise HTTPException(status_code=403, detail="Access denied: path outside allowed directory")
            if not os.path.exists(candidate):
                logger.error(f"Stream video not found: {candidate} (from video_path: {video_path})")
                raise HTTPException(status_code=404, detail="Video file not found")
            resolved_path = candidate

    if model_id == "yolo_only" or model_id == "none":
        model_path = "yolo_only"
    else:
        model_path = await _resolve_model_path(model_id)

    # ลงทะเบียน Cancellation Event สำหรับ Session นี้
    if not session_id:
        session_id = uuid.uuid4().hex
    cancel_event = asyncio.Event()
    _active_stream_cancellations[session_id] = cancel_event

    return StreamingResponse(
        generate_video_stream(request, resolved_path, model_path, threshold, cancel_event, session_id, start_sec, cam_info),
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
    file_ext = os.path.splitext(file.filename or "video.mp4")[1].lower()
    if file_ext not in ALLOWED_VIDEO_EXTS:
        raise HTTPException(status_code=400, detail="รองรับเฉพาะไฟล์วิดีโอ (.mp4, .avi, .mov, .mkv, .webm)")
    temp_path = os.path.join(settings.UPLOADS_DIR, f"stream_{uuid.uuid4().hex}{file_ext}")
    await save_upload_with_limit(file, temp_path, settings.MAX_VIDEO_UPLOAD_MB)

    # H-04 Fix: ลบไฟล์ temp เก่าทุกครั้งที่อัปโหลดไฟล์ใหม่
    background_tasks.add_task(cleanup_old_temp_files)

    return {"video_path": temp_path}


@router.post("/process_frame")
async def process_browser_frame(
    file: UploadFile = File(...),
    threshold: float = Form(0.5),
    model_id: str = Form(None),
    session_id: str = Form(None),
    camera_name: str = Form("กล้องในตัวเครื่อง (Built-in Camera)")
):
    """
    รับภาพเฟรมสดจากกล้องในตัวเครื่อง (HTML5 getUserMedia)
    ประมวลผล AI (YOLO11 Pose + BiGRU BEST_NOW2 PyTorch) แบบ Real-time
    สร้าง Incident + บันทึก Snapshot + กระจายแจ้งเตือน Real-Time ทันที
    """
    try:
        content = await file.read(10 * 1024 * 1024 + 1)
        if len(content) > 10 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Frame too large (max 10 MB)")
        nparr = np.frombuffer(content, np.uint8)
        frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if frame is None:
            raise HTTPException(status_code=400, detail="Cannot decode image frame")

        model_path = await _resolve_model_path(model_id)
        engine = await asyncio.to_thread(get_engine, model_path, threshold, f"browser:{session_id or 'default'}")

        # ปรับขนาดภาพเพื่อความเร็วสูงสุดในการคำนวณ (Max 640px)
        h, w = frame.shape[:2]
        if w > 640:
            scale = 640.0 / w
            process_frame = cv2.resize(frame, (640, int(h * scale)), interpolation=cv2.INTER_LINEAR)
        else:
            process_frame = frame

        t0 = time.time()
        fight_events = await asyncio.to_thread(engine.process_frame, process_frame)
        infer_latency_ms = round((time.time() - t0) * 1000, 1)

        fight_detected = False
        max_conf = 0.0
        track_ids = []

        if fight_events:
            for ev in fight_events:
                conf = float(ev.get("confidence", 0.0))
                if conf >= threshold:
                    fight_detected = True
                    max_conf = max(max_conf, conf)
                    track_ids.extend(ev.get("track_ids", []))

        # วาด Pose Skeleton และกรอบตรวจจับ
        annotated = engine.annotate_frame(process_frame, fight_events)
        # Recent annotated frames of THIS browser session, used for the evidence clip.
        if not hasattr(engine, "browser_frame_buffer"):
            engine.browser_frame_buffer = deque(maxlen=int(15 * CLIP_PRE_SECONDS))  # page sends ~15 fps
            engine.browser_open_clips = []
        engine.browser_frame_buffer.append(annotated)
        for clip in engine.browser_open_clips:
            clip.add(annotated)
        engine.browser_open_clips = [c for c in engine.browser_open_clips if not c.done.is_set()]

        # หากพบการวิวาท บันทึก Incident และส่ง Notification
        incident_id = None
        if fight_detected:
            now_sec = time.time()
            last_record = getattr(engine, "_last_browser_incident_time", 0.0)
            if now_sec - last_record > 5.0:
                engine._last_browser_incident_time = now_sec
                browser_clip = ClipCollector(engine.browser_frame_buffer, 15.0)
                engine.browser_open_clips.append(browser_clip)
                incident_id = f"inc_builtin_{int(now_sec)}_{uuid.uuid4().hex[:6]}"
                cam_info = {
                    "camera_id": "builtin_cam",
                    "camera_name": camera_name,
                    "location": "กล้องในตัวเครื่อง (Local Device)"
                }
                asyncio.create_task(_record_stream_incident(
                    fight_events=fight_events,
                    annotated_frame=annotated,
                    video_name="builtin_camera_live",
                    camera_info=cam_info,
                    buffered_frames=browser_clip,
                    fps=15.0
                ))

        # Encode ภาพผลลัพธ์กลับเป็น JPEG base64 เพื่อแสดงผลบนหน้าจอ
        _, buffer = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 80])
        b64_frame = base64.b64encode(buffer).decode("utf-8")

        return {
            "ok": True,
            "fight_detected": fight_detected,
            "confidence": round(max_conf, 3),
            "track_ids": list(set(track_ids)),
            "latency_ms": infer_latency_ms,
            "annotated_frame": f"data:image/jpeg;base64,{b64_frame}",
            "incident_id": incident_id
        }
    except Exception as e:
        logger.error(f"Error processing browser frame: {e}")
        return {"ok": False, "error": str(e), "fight_detected": False, "confidence": 0.0}


