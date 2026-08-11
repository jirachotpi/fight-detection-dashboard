from fastapi import APIRouter, HTTPException, Depends, status
from app.core.database import get_db
from app.api.auth import get_current_user, require_admin
from app.schemas.schemas import CameraCreate, CameraUpdate, CameraOut
from datetime import datetime, timezone
from bson import ObjectId
from bson.errors import InvalidId
import httpx, os

router = APIRouter()

def validate_object_id(id_str: str) -> ObjectId:
    try:
        return ObjectId(id_str)
    except InvalidId:
        raise HTTPException(status_code=400, detail="Invalid ID format")


def doc_to_camera_out(doc: dict) -> CameraOut:
    return CameraOut(
        id=str(doc["_id"]),
        name=doc["name"],
        source_type=doc.get("source_type", "rtsp"),
        source_url=doc["source_url"],
        location=doc.get("location", ""),
        status=doc.get("status", "stopped"),
        threshold=doc.get("threshold", 0.5),
        is_active=doc.get("is_active", True),
        last_seen=doc.get("last_seen"),
        created_at=doc["created_at"]
    )


@router.get("", response_model=list[CameraOut])
async def list_cameras(current_user: dict = Depends(get_current_user)):
    db = get_db()
    cameras = await db.cameras.find({}).sort("created_at", -1).to_list(100)
    return [doc_to_camera_out(c) for c in cameras]


@router.get("/{camera_id}", response_model=CameraOut)
async def get_camera(camera_id: str, current_user: dict = Depends(get_current_user)):
    db = get_db()
    camera = await db.cameras.find_one({"_id": validate_object_id(camera_id)})
    if not camera:
        raise HTTPException(status_code=404, detail="Camera not found")
    return doc_to_camera_out(camera)


@router.post("", response_model=CameraOut)
async def create_camera(data: CameraCreate, admin: dict = Depends(require_admin)):
    db = get_db()
    doc = {
        **data.model_dump(),
        "status": "stopped",
        "last_seen": None,
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.cameras.insert_one(doc)
    doc["_id"] = result.inserted_id
    return doc_to_camera_out(doc)


@router.put("/{camera_id}", response_model=CameraOut)
async def update_camera(camera_id: str, data: CameraUpdate, admin: dict = Depends(require_admin)):
    db = get_db()
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No data to update")
    result = await db.cameras.find_one_and_update(
        {"_id": validate_object_id(camera_id)},
        {"$set": update_data},
        return_document=True
    )
    if not result:
        raise HTTPException(status_code=404, detail="Camera not found")
    return doc_to_camera_out(result)


@router.delete("/{camera_id}", status_code=204)
async def delete_camera(camera_id: str, admin: dict = Depends(require_admin)):
    db = get_db()
    result = await db.cameras.delete_one({"_id": validate_object_id(camera_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Camera not found")


@router.post("/{camera_id}/status")
async def update_camera_status(
    camera_id: str,
    body: dict,
    current_user: dict = Depends(get_current_user)
):
    """AI engine ส่งสถานะกล้องมา update"""
    db = get_db()
    await db.cameras.update_one(
        {"_id": validate_object_id(camera_id)},
        {"$set": {
            "status": body.get("status", "online"),
            "last_seen": datetime.now(timezone.utc)
        }}
    )
    return {"ok": True}
