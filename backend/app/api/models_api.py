from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form, Request
from app.core.database import get_db
from app.api.auth import get_current_user, require_admin
from app.schemas.schemas import AIModelCreate, AIModelOut
from app.core.config import settings
from app.core.redis import get_redis
from app.core.uploads import save_upload_with_limit
from datetime import datetime, timezone
from bson import ObjectId
import os, re, uuid, json, logging, asyncio

router = APIRouter()
logger = logging.getLogger(__name__)

MODELS_DIR = "./models"

# .h5 is not accepted: legacy HDF5 Keras files can carry Lambda-layer bytecode.
ALLOWED_MODEL_EXTS = (".keras", ".pt", ".pth")


def _safe_name(name: str) -> str:
    """Keep only a plain file name made of safe characters."""
    base = os.path.basename((name or "").replace("\\", "/"))
    return re.sub(r"[^A-Za-z0-9._-]", "_", base)[:120] or "model"


def _check_pytorch_weights(path: str) -> None:
    """Open the file the same way the detector does: weights only, no pickled code."""
    import torch
    torch.load(path, map_location="cpu", weights_only=True)


def doc_to_model_out(doc: dict) -> AIModelOut:
    return AIModelOut(
        id=str(doc["_id"]),
        filename=doc["filename"],
        display_name=doc["display_name"],
        architecture=doc.get("architecture", "BiGRU"),
        metrics=doc.get("metrics", {}),
        is_active=doc.get("is_active", False),
        sequence_length=doc.get("sequence_length", 64),
        num_features=doc.get("num_features", 9),
        file_size_mb=doc.get("file_size_mb", 0.0),
        uploaded_at=doc.get("uploaded_at", datetime.now(timezone.utc)),
        uploaded_by=doc.get("uploaded_by", "system")
    )


@router.get("", response_model=list[AIModelOut])
async def list_models(current_user: dict = Depends(get_current_user)):
    db = get_db()
    models = await db.ai_models.find({}).sort("uploaded_at", -1).to_list(50)
    return [doc_to_model_out(m) for m in models]


@router.get("/active", response_model=AIModelOut)
async def get_active_model(current_user: dict = Depends(get_current_user)):
    db = get_db()
    model = await db.ai_models.find_one({"is_active": True})
    if not model:
        raise HTTPException(status_code=404, detail="No active model found")
    return doc_to_model_out(model)


@router.post("/upload", response_model=AIModelOut)
async def upload_model(
    file: UploadFile = File(...),
    display_name: str = Form(...),
    architecture: str = Form(default="BiGRU"),
    accuracy: float = Form(default=None),
    f1_fight: float = Form(default=None),
    auc_roc: float = Form(default=None),
    recall_fight: float = Form(default=None),
    current_user: dict = Depends(require_admin)
):
    original_name = _safe_name(file.filename)
    lower_name = original_name.lower()
    if not lower_name.endswith(ALLOWED_MODEL_EXTS):
        raise HTTPException(status_code=400, detail="Only .keras, .pt, or .pth files are supported")

    os.makedirs(MODELS_DIR, exist_ok=True)
    safe_filename = f"model_{uuid.uuid4().hex[:8]}_{original_name}"
    model_path = os.path.join(MODELS_DIR, safe_filename)

    size_bytes = await save_upload_with_limit(file, model_path, settings.MAX_MODEL_UPLOAD_MB)

    is_pytorch = lower_name.endswith((".pt", ".pth"))
    if is_pytorch:
        try:
            await asyncio.to_thread(_check_pytorch_weights, model_path)
        except Exception as e:
            os.remove(model_path)
            logger.warning(f"Rejected model upload {original_name}: {e}")
            raise HTTPException(
                status_code=400,
                detail="ไฟล์ .pt ต้องเป็น state_dict (weights) ล้วน ไฟล์ที่มีโค้ดหรือ object อื่นปนอยู่ไม่ได้รับอนุญาต"
            )

    file_size_mb = round(size_bytes / (1024 * 1024), 2)
    seq_len = 24 if is_pytorch else 64
    num_feats = 57 if is_pytorch else 9
    arch_default = "BiLSTM-Attn" if is_pytorch else architecture

    db = get_db()
    doc = {
        "filename": safe_filename,
        "display_name": display_name,
        "architecture": arch_default,
        "metrics": {
            "accuracy": accuracy,
            "f1_fight": f1_fight,
            "auc_roc": auc_roc,
            "recall_fight": recall_fight
        },
        "is_active": False,
        "sequence_length": seq_len,
        "num_features": num_feats,
        "file_size_mb": file_size_mb,
        "uploaded_at": datetime.now(timezone.utc),
        "uploaded_by": current_user.get("username", "admin")
    }
    result = await db.ai_models.insert_one(doc)
    doc["_id"] = result.inserted_id
    return doc_to_model_out(doc)


@router.post("/{model_id}/activate", response_model=AIModelOut)
async def activate_model(model_id: str, current_user: dict = Depends(require_admin)):
    db = get_db()
    query = {"_id": model_id}
    if ObjectId.is_valid(model_id):
        query = {"$or": [{"_id": ObjectId(model_id)}, {"_id": model_id}]}

    model = await db.ai_models.find_one(query)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    # Deactivate all → activate selected
    await db.ai_models.update_many({}, {"$set": {"is_active": False}})
    result = await db.ai_models.find_one_and_update(
        query,
        {"$set": {"is_active": True}},
        return_document=True
    )

    # Signal AI workers to reload model via Redis
    redis = get_redis()
    if redis:
        try:
            await redis.publish("model_reload", json.dumps({
                "model_path": os.path.join(MODELS_DIR, model["filename"]),
                "model_id": str(model["_id"])
            }))
        except Exception as e:
            logger.warning(f"Could not publish model_reload to Redis: {e}")

    return doc_to_model_out(result)


@router.delete("/{model_id}", status_code=204)
async def delete_model(model_id: str, current_user: dict = Depends(require_admin)):
    db = get_db()
    query = {"_id": model_id}
    if ObjectId.is_valid(model_id):
        query = {"$or": [{"_id": ObjectId(model_id)}, {"_id": model_id}]}

    model = await db.ai_models.find_one(query)
    if not model:
        raise HTTPException(status_code=404, detail="ไม่พบโมเดลที่ต้องการลบ")
    if model.get("is_active"):
        raise HTTPException(status_code=400, detail="ไม่สามารถลบโมเดลที่กำลังเปิดใช้งานอยู่ได้ กรุณาสลับเปิดใช้งานโมเดลอื่นก่อนลบ")

    filename = model.get("filename", "")
    possible_paths = [
        os.path.join(MODELS_DIR, filename),
        os.path.join("models", filename),
        os.path.join("ai_engine", "models", filename)
    ]
    for path in possible_paths:
        if os.path.exists(path):
            try:
                os.remove(path)
            except OSError:
                pass

    await db.ai_models.delete_one(query)
    return None
