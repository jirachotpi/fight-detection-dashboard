import sys, os

_root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
_ai_dir = os.path.join(_root_dir, "ai_engine")
if _root_dir not in sys.path:
    sys.path.insert(0, _root_dir)
if _ai_dir not in sys.path:
    sys.path.insert(0, _ai_dir)

def _get_int_max_str_digits() -> int:
    return 4300

def _set_int_max_str_digits(maxdigits: int) -> None:
    pass

if not hasattr(sys, 'get_int_max_str_digits'):
    sys.get_int_max_str_digits = _get_int_max_str_digits

if not hasattr(sys, 'set_int_max_str_digits'):
    sys.set_int_max_str_digits = _set_int_max_str_digits

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
from app.core.database import connect_db, disconnect_db
from app.core.redis import connect_redis, disconnect_redis
from app.core.config import settings
from app.core.security import hash_password
from app.core.database import get_db
from app.api import auth, cameras, incidents, models_api, events, websocket, stream, system, semantic
import logging, os
from datetime import datetime, timezone

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Starting Fight Detection API...")
    await connect_db()
    await connect_redis()

    # Ensure storage dirs exist
    for d in [settings.CLIPS_DIR, settings.THUMBNAILS_DIR, settings.UPLOADS_DIR]:
        os.makedirs(d, exist_ok=True)

    # Create default admin user if no users exist
    db = get_db()
    user_count = await db.users.count_documents({})
    if user_count == 0:
        await db.users.insert_one({
            "username": "admin",
            "email": "admin@localhost",
            "password_hash": hash_password("admin1234"),
            "role": "admin",
            "is_active": True,
            "created_at": datetime.now(timezone.utc)
        })
        logger.info("Default admin user created (admin / admin1234) — CHANGE PASSWORD IMMEDIATELY!")

    # Ensure only BiGRU BEST_NOW2 model is registered in MongoDB
    try:
        models_count = await db.ai_models.count_documents({})
        active_best = await db.ai_models.find_one({"filename": "fight_detection_final_BiGRU_BEST_NOW2_gpu.pt"})
        if models_count != 1 or not active_best:
            models_to_seed = [
                {
                    "filename": "fight_detection_final_BiGRU_BEST_NOW2_gpu.pt",
                    "display_name": "BiGRU BEST_NOW2 (PyTorch .pt + Moving Avg W=7) — Acc: 97.4%, Precision: 90.6%",
                    "architecture": "BiGRU (PyTorch GPU)",
                    "metrics": {
                        "accuracy": 0.9735,
                        "f1_fight": 0.8914,
                        "recall_fight": 0.8777,
                        "precision_fight": 0.9055,
                        "auc_roc": 0.9807
                    },
                    "is_active": True,
                    "sequence_length": 64,
                    "num_features": 9,
                    "file_size_mb": 0.44,
                    "uploaded_at": datetime.now(timezone.utc),
                    "uploaded_by": "System"
                }
            ]
            await db.ai_models.delete_many({})
            await db.ai_models.insert_many(models_to_seed)
            logger.info("Seeded only BiGRU BEST_NOW2 (.pt) model registry in MongoDB")
    except Exception as e:
        logger.warning(f"Could not seed default AI model: {e}")

    # Ensure default built-in camera / local webcam exists for zero-config live testing
    try:
        webcam_cam = await db.cameras.find_one({"source_type": "webcam"})
        if not webcam_cam:
            await db.cameras.insert_one({
                "name": "กล้องในตัวเครื่อง / เว็บแคม (Built-in Camera 0)",
                "source_type": "webcam",
                "source_url": "0",
                "location": "จุดตรวจหลักในตัวเครื่อง (Built-in / Local)",
                "status": "online",
                "threshold": 0.5,
                "is_active": True,
                "last_seen": datetime.now(timezone.utc),
                "created_at": datetime.now(timezone.utc)
            })
            logger.info("Default local built-in camera (Index 0) seeded into MongoDB.")
    except Exception as e:
        logger.warning(f"Could not seed default camera: {e}")

    # Pre-warm AI Engine in background so video testing and camera streaming start instantly
    try:
        from app.api.stream import get_engine
        import asyncio
        asyncio.create_task(asyncio.to_thread(get_engine))
        logger.info("Pre-warming AI Engine (YOLO + BiGRU) in memory...")
    except Exception as e:
        logger.warning(f"Could not pre-warm AI engine: {e}")

    yield

    # Shutdown
    await disconnect_redis()
    await disconnect_db()
    logger.info("API shutdown complete")


app = FastAPI(
    title="Fight Detection Dashboard API",
    description="Real-time fight detection system for CCTV cameras",
    version="1.0.0",
    lifespan=lifespan
)

# CORS - รองรับทั้ง Localhost, settings.ALLOWED_ORIGINS, Dashboard URL, และ Regex สำหรับ Vercel/LAN IP
_configured_origins = set([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    settings.DASHBOARD_URL,
])
for orig in settings.ALLOWED_ORIGINS.split(","):
    if orig.strip():
        _configured_origins.add(orig.strip())

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(_configured_origins),
    allow_origin_regex=r"^https?://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router,        prefix="/api/auth",      tags=["Auth"])
app.include_router(cameras.router,     prefix="/api/cameras",   tags=["Cameras"])
app.include_router(incidents.router,   prefix="/api/incidents", tags=["Incidents"])
app.include_router(models_api.router,  prefix="/api/models",    tags=["AI Models"])
app.include_router(events.router,      prefix="/api/events",    tags=["Events"])
app.include_router(stream.router,      prefix="/api/stream",    tags=["Live Stream"])
app.include_router(system.router,      prefix="/api/system",    tags=["System Settings"])
app.include_router(semantic.router,    prefix="/api/semantic",  tags=["Semantic Search"])
app.include_router(websocket.router)

# Static file serving
from fastapi.staticfiles import StaticFiles
os.makedirs(settings.THUMBNAILS_DIR, exist_ok=True)
os.makedirs(settings.UPLOADS_DIR, exist_ok=True)
os.makedirs(settings.CLIPS_DIR, exist_ok=True)
app.mount("/thumbnails", StaticFiles(directory=settings.THUMBNAILS_DIR), name="thumbnails")
app.mount("/uploads", StaticFiles(directory=settings.UPLOADS_DIR), name="uploads")
app.mount("/clips", StaticFiles(directory=settings.CLIPS_DIR), name="clips")


@app.get("/")
async def root():
    return {
        "name": "Fight Detection Dashboard API",
        "version": "1.0.0",
        "status": "running",
        "docs": "/docs"
    }


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/api/public-stats")
async def get_public_stats():
    """สถิติภาพรวมสำหรับแสดงบนหน้าแรก (Landing Page) โดยไม่ต้องเข้าสู่ระบบ"""
    db = get_db()
    total_incidents = 0
    cameras_online = 0
    cameras_total = 0
    active_model_info = None

    if db is not None:
        try:
            total_incidents = await db.incidents.count_documents({})
            cameras_online = await db.cameras.count_documents({"status": "online"})
            cameras_total = await db.cameras.count_documents({})
            active_model = await db.ai_models.find_one({"is_active": True})
            if active_model:
                active_model_info = {
                    "display_name": active_model.get("display_name", ""),
                    "architecture": active_model.get("architecture", ""),
                    "metrics": active_model.get("metrics", {}),
                    "filename": active_model.get("filename", "")
                }
        except Exception as e:
            logger.warning(f"Error fetching public stats: {e}")

    return {
        "status": "online",
        "total_incidents": total_incidents,
        "cameras_online": cameras_online,
        "cameras_total": cameras_total,
        "active_model": active_model_info
    }


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error: {exc}", exc_info=True)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})
