from fastapi import APIRouter, HTTPException, Header, UploadFile, File, Form
from app.core.database import get_db
from app.core.config import settings
from app.core.redis import get_redis
from app.api.websocket import notify_fight_event
from app.services.alert_service import send_fight_alert_email
from app.schemas.schemas import FightEventIn
from datetime import datetime, timezone
from bson import ObjectId
from bson.errors import InvalidId
import os, aiofiles, uuid, json, logging, asyncio

router = APIRouter()
logger = logging.getLogger(__name__)

def validate_object_id(id_str: str) -> ObjectId:
    try:
        return ObjectId(id_str)
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid ID format")


async def verify_api_key(x_api_key: str = Header(...)):
    if x_api_key != settings.AI_ENGINE_API_KEY:
        raise HTTPException(status_code=403, detail="Invalid API key")


@router.post("/fight")
async def receive_fight_event(
    camera_id: str = Form(...),
    events: str = Form(...),           # JSON string
    timestamp: str = Form(...),
    thumbnail: UploadFile = File(None),
    x_api_key: str = Header(...)
):
    """รับ fight event จาก AI engine → บันทึก → แจ้งเตือน"""
    if x_api_key != settings.AI_ENGINE_API_KEY:
        raise HTTPException(status_code=403, detail="Invalid API key")

    db = get_db()
    events_list = json.loads(events)

    # Save thumbnail
    thumbnail_path = None
    thumbnail_bytes = None
    if thumbnail:
        os.makedirs(settings.THUMBNAILS_DIR, exist_ok=True)
        filename = f"thumb_{uuid.uuid4().hex}.jpg"
        thumbnail_path = os.path.join(settings.THUMBNAILS_DIR, filename)
        thumbnail_bytes = await thumbnail.read()
        async with aiofiles.open(thumbnail_path, "wb") as f:
            await f.write(thumbnail_bytes)

    # Get camera info
    camera = await db.cameras.find_one({"_id": validate_object_id(camera_id)})
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")

    # Update camera status
    await db.cameras.update_one(
        {"_id": validate_object_id(camera_id)},
        {"$set": {"status": "online", "last_seen": datetime.now(timezone.utc)}}
    )

    # Save each event as incident
    incident_ids = []
    for event in events_list:
        doc = {
            "camera_id": validate_object_id(camera_id),
            "camera_name": camera["name"],
            "location": camera.get("location", ""),
            "confidence": float(event.get("confidence", 0)),
            "track_ids": event.get("track_ids", []),
            "thumbnail_path": thumbnail_path,
            "clip_path": None,
            "model_used": event.get("model_used", ""),
            "alert_sent": False,
            "reviewed": False,
            "reviewed_by": None,
            "review_note": None,
            "timestamp": datetime.fromisoformat(timestamp) if timestamp else datetime.now(timezone.utc),
            "duration_seconds": event.get("duration_seconds", 0)
        }
        result = await db.incidents.insert_one(doc)
        incident_ids.append(str(result.inserted_id))

        # Save notification
        await db.notifications.insert_one({
            "incident_id": result.inserted_id,
            "camera_name": camera["name"],
            "location": camera.get("location", ""),
            "confidence": doc["confidence"],
            "read_by": [],
            "timestamp": doc["timestamp"]
        })

        # Mark alert sent status
        alert_data = {
            "id": str(result.inserted_id),
            "camera_name": camera["name"],
            "location": camera.get("location", ""),
            "confidence": doc["confidence"],
            "timestamp": timestamp
        }

        # Send email alert (async, non-blocking) only if SMTP is configured
        if settings.alert_email_list and settings.SMTP_USER and settings.SMTP_HOST:
            async def _send_and_update(inc_id, adata, thumb):
                success = await send_fight_alert_email(adata, thumb)
                if success:
                    await db.incidents.update_one(
                        {"_id": inc_id},
                        {"$set": {"alert_sent": True}}
                    )
            asyncio.create_task(_send_and_update(result.inserted_id, alert_data, thumbnail_bytes))

        # WebSocket broadcast
        ws_event = {
            "type": "fight_detected",
            "incident_id": str(result.inserted_id),
            "camera_id": camera_id,
            "camera_name": camera["name"],
            "location": camera.get("location", ""),
            "confidence": doc["confidence"],
            "timestamp": timestamp
        }
        await notify_fight_event(ws_event)

        # Redis broadcast (for multi-server setup)
        redis = get_redis()
        if redis:
            await redis.publish("fight_events", json.dumps(ws_event, default=str))

    return {"ok": True, "incident_ids": incident_ids}


@router.post("/camera-status")
async def update_camera_status(
    camera_id: str = Form(...),
    status: str = Form(...),
    x_api_key: str = Header(...)
):
    """AI engine อัปเดตสถานะกล้อง"""
    if x_api_key != settings.AI_ENGINE_API_KEY:
        raise HTTPException(status_code=403, detail="Invalid API key")
    db = get_db()
    await db.cameras.update_one(
        {"_id": validate_object_id(camera_id)},
        {"$set": {"status": status, "last_seen": datetime.now(timezone.utc)}}
    )

    # Broadcast to WebSocket
    await notify_fight_event({
        "type": "camera_status",
        "camera_id": camera_id,
        "status": status,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    return {"ok": True}
