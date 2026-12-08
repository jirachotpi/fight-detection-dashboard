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
from app.core.security import hash_password, verify_password
from app.core.database import get_db
from app.api import auth, cameras, incidents, models_api, events, websocket, stream, system, semantic
from app.api.auth import get_current_user, user_from_token
from fastapi import Depends
import logging, os, secrets
from datetime import datetime, timezone

# Old built-in password that is published in the git history; only used to detect it.
_LEGACY_DEFAULT_ADMIN_PASSWORD = "admin1234"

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

    # Create the first admin user if no users exist. The password comes from
    # ADMIN_PASSWORD; without it a random one is generated and printed once.
    db = get_db()
    user_count = await db.users.count_documents({})
    if user_count == 0:
        admin_password = settings.ADMIN_PASSWORD or secrets.token_urlsafe(12)
        await db.users.insert_one({
            "username": "admin",
            "email": "admin@localhost",
            "password_hash": hash_password(admin_password),
            "role": "admin",
            "is_active": True,
            "created_at": datetime.now(timezone.utc)
        })
        if settings.ADMIN_PASSWORD:
            logger.info("Initial admin user created with the password from ADMIN_PASSWORD.")
        else:
            logger.warning(
                "Initial admin user created. Username: admin  Password: %s  "
                "(shown only once — sign in and change it, or set ADMIN_PASSWORD in .env)",
                admin_password,
            )
    else:
        # Replace the old built-in default password, which is public on GitHub.
        legacy_admin = await db.users.find_one({"username": "admin"})
        if legacy_admin and verify_password(_LEGACY_DEFAULT_ADMIN_PASSWORD, legacy_admin.get("password_hash", "")):
            if settings.ADMIN_PASSWORD and settings.ADMIN_PASSWORD != _LEGACY_DEFAULT_ADMIN_PASSWORD:
                await db.users.update_one(
                    {"_id": legacy_admin["_id"]},
                    {"$set": {"password_hash": hash_password(settings.ADMIN_PASSWORD)}}
                )
                logger.info("[SECURITY] Admin password was the old public default; replaced with ADMIN_PASSWORD.")
            else:
                logger.warning(
                    "[SECURITY] The 'admin' account still uses the old public default password. "
                    "Change it now (Settings or POST /api/auth/change-password), or set ADMIN_PASSWORD in .env and restart."
                )

    # Make sure the default BiGRU model is registered with its current metrics.
    # Other registered models (e.g. uploaded by an admin) are left untouched, and the
    # active choice is kept; the default only becomes active if nothing else is.
    try:
        default_model = {
            "display_name": "BiGRU BEST_NOW2 (PyTorch .pt + Moving Avg W=7) — Acc: 96.8%, F1: 87.0%",
            "architecture": "BiGRU (PyTorch GPU)",
            "metrics": {
                "accuracy": 0.9679,
                "f1_fight": 0.8702,
                "recall_fight": 0.8691,
                "precision_fight": 0.8714,
                "auc_roc": 0.9807
            },
            "sequence_length": 64,
            "num_features": 9,
            "file_size_mb": 0.44,
        }
        default_filename = "fight_detection_final_BiGRU_BEST_NOW2_gpu.pt"
        existing = await db.ai_models.find_one({"filename": default_filename})
        if existing:
            await db.ai_models.update_one({"_id": existing["_id"]}, {"$set": default_model})
        else:
            await db.ai_models.insert_one({
                "filename": default_filename,
                **default_model,
                "is_active": False,
                "uploaded_at": datetime.now(timezone.utc),
                "uploaded_by": "System",
            })
            logger.info("Registered default BiGRU BEST_NOW2 (.pt) model")
        if await db.ai_models.count_documents({"is_active": True}) == 0:
            await db.ai_models.update_one({"filename": default_filename}, {"$set": {"is_active": True}})
        # Camera workers read this key to load the active model.
        from app.core.redis import get_redis
        redis = get_redis()
        active = await db.ai_models.find_one({"is_active": True})
        if redis and active:
            await redis.set("active_model_path", os.path.join(_ai_dir, "models", active["filename"]))
    except Exception as e:
        logger.warning(f"Could not register default AI model: {e}")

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

# CORS — only the dashboard's own origins. Access through a tunnel or LAN IP goes
# through the Next.js proxy (same origin), so it does not need an entry here.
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
    allow_origins=sorted(o for o in _configured_origins if o),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
_login_required = [Depends(get_current_user)]
app.include_router(auth.router,        prefix="/api/auth",      tags=["Auth"])
app.include_router(cameras.router,     prefix="/api/cameras",   tags=["Cameras"])
app.include_router(incidents.router,   prefix="/api/incidents", tags=["Incidents"])
app.include_router(models_api.router,  prefix="/api/models",    tags=["AI Models"])
app.include_router(events.router,      prefix="/api/events",    tags=["Events"])
app.include_router(stream.router,      prefix="/api/stream",    tags=["Live Stream"], dependencies=_login_required)
app.include_router(system.router,      prefix="/api/system",    tags=["System Settings"])
app.include_router(semantic.router,    prefix="/api/semantic",  tags=["Semantic Search"], dependencies=_login_required)
app.include_router(websocket.router)

# Static file serving (login required — these folders hold evidence snapshots and video)
from fastapi.staticfiles import StaticFiles
os.makedirs(settings.THUMBNAILS_DIR, exist_ok=True)
os.makedirs(settings.UPLOADS_DIR, exist_ok=True)
os.makedirs(settings.CLIPS_DIR, exist_ok=True)

_PROTECTED_FILE_PREFIXES = ("/thumbnails/", "/uploads/", "/clips/")


@app.middleware("http")
async def require_login_for_media_files(request: Request, call_next):
    if request.url.path.startswith(_PROTECTED_FILE_PREFIXES):
        token = request.query_params.get("token")
        auth_header = request.headers.get("authorization", "")
        if not token and auth_header.lower().startswith("bearer "):
            token = auth_header[7:].strip()
        if not await user_from_token(token):
            return JSONResponse(status_code=401, content={"detail": "Not authenticated"})
    return await call_next(request)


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
