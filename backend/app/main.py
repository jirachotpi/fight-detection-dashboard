import sys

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
from app.api import auth, cameras, incidents, models_api, events, websocket, stream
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

    # Ensure Ultra-Fast BiGRU GPU Model (fight_detection_final_BiGRU_gpu.pt) is registered and active in MongoDB
    try:
        await db.ai_models.update_many(
            {"filename": {"$ne": "fight_detection_final_BiGRU_gpu.pt"}},
            {"$set": {"is_active": False}}
        )
        bigru_gpu = await db.ai_models.find_one({"filename": "fight_detection_final_BiGRU_gpu.pt"})
        if bigru_gpu:
            await db.ai_models.update_one({"_id": bigru_gpu["_id"]}, {"$set": {"is_active": True}})
            logger.info(f"✅ Activated BiGRU GPU Model: {bigru_gpu.get('display_name')}")
        else:
            bigru_gpu_doc = {
                "filename": "fight_detection_final_BiGRU_gpu.pt",
                "display_name": "BiGRU Fight Detection (GPU Ultra-Fast - 0.2ms)",
                "architecture": "BiGRU",
                "metrics": {
                    "accuracy": 0.945,
                    "f1_fight": 0.932,
                    "auc_roc": 0.978,
                    "recall_fight": 0.925
                },
                "is_active": True,
                "sequence_length": 64,
                "num_features": 9,
                "file_size_mb": 0.43,
                "uploaded_at": datetime.now(timezone.utc),
                "uploaded_by": "system"
            }
            await db.ai_models.insert_one(bigru_gpu_doc)
            logger.info(f"✅ Registered and activated BiGRU GPU model: {bigru_gpu_doc['display_name']}")

        # Register legacy BiGRU model
        existing_bigru = await db.ai_models.find_one({"filename": "fight_detection_final_BiGRU_leatest.keras"})
        if not existing_bigru:
            bigru_doc = {
                "filename": "fight_detection_final_BiGRU_leatest.keras",
                "display_name": "BiGRU Fight Detection (Keras Legacy)",
                "architecture": "BiGRU",
                "metrics": {
                    "accuracy": 0.945,
                    "f1_fight": 0.932,
                    "auc_roc": 0.978,
                    "recall_fight": 0.925
                },
                "is_active": False,
                "sequence_length": 64,
                "num_features": 9,
                "file_size_mb": 1.31,
                "uploaded_at": datetime.now(timezone.utc),
                "uploaded_by": "system"
            }
            await db.ai_models.insert_one(bigru_doc)
    except Exception as e:
        logger.warning(f"Could not seed default AI models: {e}")

    # Pre-warm AI Engine in background so video testing and camera streaming start instantly
    try:
        from app.api.stream import get_engine
        import asyncio
        asyncio.create_task(asyncio.to_thread(get_engine))
        logger.info("⚡ Pre-warming AI Engine (YOLO + BiGRU) in memory...")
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

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "https://*.vercel.app",
        settings.DASHBOARD_URL,
    ],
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
app.include_router(websocket.router)

# Static file serving
from fastapi.staticfiles import StaticFiles
os.makedirs(settings.THUMBNAILS_DIR, exist_ok=True)
os.makedirs(settings.UPLOADS_DIR, exist_ok=True)
os.makedirs(settings.CLIPS_DIR, exist_ok=True)
app.mount("/thumbnails", StaticFiles(directory=settings.THUMBNAILS_DIR), name="thumbnails")
app.mount("/uploads", StaticFiles(directory=settings.UPLOADS_DIR), name="uploads")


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


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error: {exc}", exc_info=True)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})
