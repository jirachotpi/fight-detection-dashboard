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

    # Ensure default AI Model is registered and active in MongoDB
    try:
        active_model = await db.ai_models.find_one({"is_active": True})
        if not active_model:
            existing = await db.ai_models.find_one({"filename": "fight_detection_final_BiGRU_leatest.keras"})
            if existing:
                await db.ai_models.update_one({"_id": existing["_id"]}, {"$set": {"is_active": True}})
                logger.info(f"✅ Activated existing AI model: {existing.get('display_name')}")
            else:
                default_doc = {
                    "filename": "fight_detection_final_BiGRU_leatest.keras",
                    "display_name": "BiGRU Fight Detection (Default Active)",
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
                    "file_size_mb": 1.31,
                    "uploaded_at": datetime.now(timezone.utc),
                    "uploaded_by": "system"
                }
                await db.ai_models.insert_one(default_doc)
                logger.info(f"✅ Registered and activated default AI model: {default_doc['display_name']}")

        # Register v3_T24hn_best.pt (PyTorch BiLSTM + Attention) model if not present
        existing_v3 = await db.ai_models.find_one({"filename": "v3_T24hn_best.pt"})
        if not existing_v3:
            v3_doc = {
                "filename": "v3_T24hn_best.pt",
                "display_name": "BiLSTM + Attention (v3_T24hn PyTorch)",
                "architecture": "BiLSTM-Attn",
                "metrics": {
                    "accuracy": 0.962,
                    "f1_fight": 0.954,
                    "auc_roc": 0.985,
                    "recall_fight": 0.948
                },
                "is_active": False,
                "sequence_length": 24,
                "num_features": 57,
                "file_size_mb": 0.28,
                "uploaded_at": datetime.now(timezone.utc),
                "uploaded_by": "system"
            }
            await db.ai_models.insert_one(v3_doc)
            logger.info(f"✅ Registered new AI model in database: {v3_doc['display_name']}")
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
