from fastapi import APIRouter, HTTPException, Depends, Query, UploadFile, File, Form
from fastapi.responses import FileResponse
from app.core.database import get_db
from app.api.auth import get_current_user, require_admin
from app.schemas.schemas import IncidentOut, IncidentReview
from app.services.alert_service import send_fight_alert_email
from app.services.inference_service import run_inference_on_file
from app.core.uploads import ALLOWED_VIDEO_EXTS, save_upload_with_limit
from datetime import datetime, timezone
from bson import ObjectId
from bson.errors import InvalidId
from typing import Optional
import os, aiofiles, uuid

router = APIRouter()

def validate_object_id(id_str: str) -> ObjectId:
    try:
        return ObjectId(id_str)
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid ID format")


def doc_to_incident_out(doc: dict) -> IncidentOut:
    src = doc.get("source_type")
    if not src:
        cam_id_val = doc.get("camera_id")
        loc_val = doc.get("location", "")
        cam_name_val = doc.get("camera_name", "")
        if cam_id_val and loc_val != "เครื่องเล่นทดสอบวิดีโอสด" and "ทดสอบ" not in cam_name_val:
            src = "camera"
        else:
            src = "test"

    return IncidentOut(
        id=str(doc["_id"]),
        camera_id=str(doc.get("camera_id", "") or ""),
        camera_name=doc.get("camera_name", ""),
        location=doc.get("location", ""),
        confidence=doc.get("confidence", 0.0),
        track_ids=doc.get("track_ids", []),
        thumbnail_path=doc.get("thumbnail_path"),
        clip_path=doc.get("clip_path"),
        model_used=doc.get("model_used", ""),
        alert_sent=doc.get("alert_sent", False),
        reviewed=doc.get("reviewed", False),
        reviewed_by=doc.get("reviewed_by"),
        review_note=doc.get("review_note"),
        timestamp=doc.get("timestamp", datetime.now(timezone.utc)),
        duration_seconds=doc.get("duration_seconds"),
        source_type=src
    )


@router.get("", response_model=dict)
async def list_incidents(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, le=100),
    camera_id: Optional[str] = None,
    source_type: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    reviewed: Optional[bool] = None,
    current_user: dict = Depends(get_current_user)
):
    db = get_db()
    query = {}
    if camera_id:
        if ObjectId.is_valid(camera_id):
            query["$or"] = [
                {"camera_id": ObjectId(camera_id)},
                {"camera_id": camera_id}
            ]
        else:
            query["camera_id"] = camera_id
    if reviewed is not None:
        query["reviewed"] = reviewed
    if start_date or end_date:
        query["timestamp"] = {}
        if start_date:
            query["timestamp"]["$gte"] = datetime.fromisoformat(start_date)
        if end_date:
            query["timestamp"]["$lte"] = datetime.fromisoformat(end_date)

    if source_type == "camera":
        query["$and"] = [
            {"$or": [{"source_type": "camera"}, {"source_type": {"$exists": False}}]},
            {"camera_id": {"$nin": [None, ""]}},
            {"location": {"$ne": "เครื่องเล่นทดสอบวิดีโอสด"}}
        ]
    elif source_type == "test":
        query["$or"] = [
            {"source_type": "test"},
            {"camera_id": None},
            {"camera_id": ""},
            {"location": "เครื่องเล่นทดสอบวิดีโอสด"},
            {"camera_name": {"$regex": "ทดสอบ"}}
        ]

    total = await db.incidents.count_documents(query)
    skip = (page - 1) * limit
    incidents = await db.incidents.find(query).sort("timestamp", -1).skip(skip).limit(limit).to_list(limit)

    return {
        "total": total,
        "page": page,
        "limit": limit,
        "pages": (total + limit - 1) // limit,
        "items": [doc_to_incident_out(i).model_dump() for i in incidents]
    }


@router.get("/stats")
async def get_stats(current_user: dict = Depends(get_current_user)):
    db = get_db()
    from datetime import timedelta
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    total = await db.incidents.count_documents({})
    today = await db.incidents.count_documents({"timestamp": {"$gte": today_start}})
    unreviewed = await db.incidents.count_documents({"reviewed": False})
    cameras_online = await db.cameras.count_documents({"status": "online"})
    cameras_total = await db.cameras.count_documents({})

    return {
        "total_incidents": total,
        "today_incidents": today,
        "unreviewed_incidents": unreviewed,
        "cameras_online": cameras_online,
        "cameras_total": cameras_total
    }


@router.get("/{incident_id}", response_model=IncidentOut)
async def get_incident(incident_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    doc = await db.incidents.find_one({"_id": validate_object_id(incident_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Incident not found")
    return doc_to_incident_out(doc)


@router.patch("/{incident_id}/review", response_model=IncidentOut)
async def review_incident(
    incident_id: str,
    data: IncidentReview,
    current_user: dict = Depends(get_current_user)
):
    db = get_db()
    result = await db.incidents.find_one_and_update(
        {"_id": validate_object_id(incident_id)},
        {"$set": {
            "reviewed": data.reviewed,
            "reviewed_by": current_user["username"],
            "review_note": data.review_note
        }},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Incident not found")
    return doc_to_incident_out(result)


@router.delete("/clear-test/all")
async def clear_test_incidents(current_user: dict = Depends(require_admin)):
    """ล้างประวัติการตรวจจับที่มาจากการทดสอบวิดีโอทั้งหมด (Clear All Test Incidents)"""
    from app.core.config import settings
    db = get_db()
    test_query = {
        "$or": [
            {"source_type": "test"},
            {"camera_id": None},
            {"camera_id": ""},
            {"location": "เครื่องเล่นทดสอบวิดีโอสด"},
            {"camera_name": {"$regex": "ทดสอบ"}}
        ]
    }
    test_docs = await db.incidents.find(test_query).to_list(1000)
    for doc in test_docs:
        thumb = doc.get("thumbnail_path")
        if thumb:
            clean_thumb = thumb.replace("thumbnails/", "").replace("thumbnails\\", "")
            tp = os.path.join(settings.THUMBNAILS_DIR, clean_thumb)
            if os.path.exists(tp):
                try: os.remove(tp)
                except Exception: pass

        clip = doc.get("clip_path")
        if clip:
            clean_clip = clip.replace("/clips/", "").replace("clips/", "")
            cp = os.path.join(settings.CLIPS_DIR, clean_clip)
            if os.path.exists(cp):
                try: os.remove(cp)
                except Exception: pass

    result = await db.incidents.delete_many(test_query)
    return {
        "ok": True,
        "message": f"ลบประวัติการทดสอบสำเร็จทั้งหมด {result.deleted_count} รายการ",
        "deleted_count": result.deleted_count
    }


@router.post("/{incident_id}/resend-email")
async def resend_incident_email(
    incident_id: str,
    current_user: dict = Depends(require_admin)
):
    """ส่งอีเมลแจ้งเตือนสำหรับเหตุการณ์นี้ซ้ำ (Manual Resend Email Alert)"""
    from app.core.config import settings
    db = get_db()
    obj_id = validate_object_id(incident_id)
    doc = await db.incidents.find_one({"_id": obj_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Incident not found")

    alert_data = {
        "id": str(doc["_id"]),
        "camera_name": doc.get("camera_name", "Unknown"),
        "location": doc.get("location", ""),
        "confidence": doc.get("confidence", 0.0),
        "timestamp": doc.get("timestamp", datetime.now(timezone.utc)).strftime("%Y-%m-%d %H:%M:%S UTC")
    }

    thumbnail_bytes = None
    thumb_path = doc.get("thumbnail_path")
    if thumb_path:
        norm = os.path.normpath(thumb_path).lstrip("\\/")
        if norm.startswith("thumbnails/"):
            norm = norm[len("thumbnails/"):]
        full_thumb_path = os.path.abspath(os.path.join(settings.THUMBNAILS_DIR, norm))
        if os.path.exists(full_thumb_path):
            async with aiofiles.open(full_thumb_path, "rb") as f:
                thumbnail_bytes = await f.read()

    success = await send_fight_alert_email(alert_data, thumbnail_bytes)
    if success:
        await db.incidents.update_one(
            {"_id": obj_id},
            {"$set": {"alert_sent": True}}
        )
        return {"ok": True, "message": "ส่งอีเมลแจ้งเตือนสำเร็จเรียบร้อยแล้ว"}
    else:
        raise HTTPException(status_code=500, detail="ไม่สามารถส่งอีเมลแจ้งเตือนได้ กรุณาตรวจสอบการตั้งค่า SMTP ในหน้า Settings")



@router.delete("/{incident_id}")
async def delete_incident(incident_id: str, current_user: dict = Depends(require_admin)):
    """ลบรายการเหตุการณ์รายตัว พร้อมลบไฟล์ภาพ Snapshot และคลิปวิดีโอที่เกี่ยวข้อง"""
    from app.core.config import settings
    db = get_db()
    obj_id = validate_object_id(incident_id)
    doc = await db.incidents.find_one({"_id": obj_id})
    if not doc:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลเหตุการณ์ที่ต้องการลบ")

    thumb = doc.get("thumbnail_path")
    if thumb:
        clean_thumb = thumb.replace("thumbnails/", "").replace("thumbnails\\", "")
        tp = os.path.join(settings.THUMBNAILS_DIR, clean_thumb)
        if os.path.exists(tp):
            try: os.remove(tp)
            except Exception: pass

    clip = doc.get("clip_path")
    if clip:
        clean_clip = clip.replace("/clips/", "").replace("clips/", "")
        cp = os.path.join(settings.CLIPS_DIR, clean_clip)
        if os.path.exists(cp):
            try: os.remove(cp)
            except Exception: pass

    await db.incidents.delete_one({"_id": obj_id})
    await db.notifications.delete_many({"incident_id": obj_id})

    return {"ok": True, "message": "ลบข้อมูลเหตุการณ์เรียบร้อยแล้ว", "id": incident_id}


@router.post("/test")
async def test_video(
    file: UploadFile = File(...),
    model_id: Optional[str] = Form(default=None),
    threshold: float = Form(default=0.5),
    current_user: dict = Depends(get_current_user)
):
    """อัปโหลดวิดีโอและรันการวิเคราะห์"""
    from app.core.config import settings
    os.makedirs(settings.UPLOADS_DIR, exist_ok=True)

    # Save uploaded file (video types only, size-limited, streamed to disk)
    file_ext = os.path.splitext(file.filename or "video.mp4")[1].lower()
    if file_ext not in ALLOWED_VIDEO_EXTS:
        raise HTTPException(status_code=400, detail="รองรับเฉพาะไฟล์วิดีโอ (.mp4, .avi, .mov, .mkv, .webm)")
    temp_path = os.path.join(settings.UPLOADS_DIR, f"test_{uuid.uuid4().hex}{file_ext}")
    await save_upload_with_limit(file, temp_path, settings.MAX_VIDEO_UPLOAD_MB)

    try:
        result = await run_inference_on_file(temp_path, model_id=model_id, threshold=threshold)
        return result
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)


@router.get("/thumbnail/{filename:path}")
async def get_thumbnail(filename: str, current_user: dict = Depends(get_current_user)):
    """ให้บริการภาพ Snapshot/Thumbnail ของเหตุการณ์ (รองรับทั้งไฟล์ในรูทและโฟลเดอร์ย่อย เช่น semantic/)"""
    from app.core.config import settings
    # ทำความสะอาดพาธ ป้องกัน Path traversal
    normalized = os.path.normpath(filename).lstrip("\\/").replace("..", "")
    file_path = os.path.abspath(os.path.join(settings.THUMBNAILS_DIR, normalized))
    thumbnails_dir = os.path.abspath(settings.THUMBNAILS_DIR)

    # ป้องกัน Path Traversal
    if not file_path.startswith(thumbnails_dir + os.sep) and file_path != thumbnails_dir:
        raise HTTPException(status_code=403, detail="Access denied")
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Thumbnail not found")

    return FileResponse(file_path, media_type="image/jpeg")


@router.get("/clip/{filename:path}")
async def get_incident_clip(
    filename: str,
    download: bool = Query(default=False),
    current_user: dict = Depends(get_current_user)
):
    """ให้บริการไฟล์วิดีโอคลิปเหตุการณ์ (.mp4) สำหรับเล่นในเว็บหรือดาวน์โหลดไปเป็นหลักฐาน"""
    from app.core.config import settings
    # ทำความสะอาดพาธ ป้องกัน Path traversal
    normalized = os.path.normpath(filename).lstrip("\\/").replace("..", "")
    file_path = os.path.abspath(os.path.join(settings.CLIPS_DIR, normalized))
    clips_dir = os.path.abspath(settings.CLIPS_DIR)

    # ป้องกัน Path Traversal
    if not file_path.startswith(clips_dir + os.sep) and file_path != clips_dir:
        raise HTTPException(status_code=403, detail="Access denied")
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Clip not found")

    download_filename = os.path.basename(file_path)
    headers = {}
    if download:
        headers["Content-Disposition"] = f'attachment; filename="{download_filename}"'

    return FileResponse(file_path, media_type="video/mp4", headers=headers, filename=download_filename if download else None)


