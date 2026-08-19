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
