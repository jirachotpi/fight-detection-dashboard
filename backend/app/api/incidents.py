from fastapi import APIRouter, HTTPException, Depends, Query, UploadFile, File, Form
from fastapi.responses import FileResponse
from app.core.database import get_db
from app.api.auth import get_current_user
from app.schemas.schemas import IncidentOut, IncidentReview
from app.services.alert_service import send_fight_alert_email
from app.services.inference_service import run_inference_on_file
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
    return IncidentOut(
        id=str(doc["_id"]),
        camera_id=str(doc.get("camera_id", "")),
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
        duration_seconds=doc.get("duration_seconds")
    )


@router.get("", response_model=dict)
async def list_incidents(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, le=100),
    camera_id: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    reviewed: Optional[bool] = None,
    current_user: dict = Depends(get_current_user)
):
    db = get_db()
    query = {}
    if camera_id:
        query["camera_id"] = validate_object_id(camera_id)
    if reviewed is not None:
        query["reviewed"] = reviewed
    if start_date or end_date:
        query["timestamp"] = {}
        if start_date:
            query["timestamp"]["$gte"] = datetime.fromisoformat(start_date)
        if end_date:
            query["timestamp"]["$lte"] = datetime.fromisoformat(end_date)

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

    # Save uploaded file
    file_ext = os.path.splitext(file.filename or "video.mp4")[1]
    temp_path = os.path.join(settings.UPLOADS_DIR, f"test_{uuid.uuid4().hex}{file_ext}")

    async with aiofiles.open(temp_path, "wb") as f:
        content = await file.read()
        await f.write(content)

    try:
        result = await run_inference_on_file(temp_path, model_id=model_id, threshold=threshold)
        return result
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)


@router.get("/thumbnail/{filename:path}")
async def get_thumbnail(filename: str):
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
    download: bool = Query(default=False)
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


