from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)

client: AsyncIOMotorClient = None
db = None


async def connect_db():
    global client, db
    try:
        client = AsyncIOMotorClient(settings.MONGODB_URL)
        db = client[settings.MONGODB_DB]
        # Test connection
        await client.admin.command("ping")
        logger.info(f"[DB] Connected to MongoDB: {settings.MONGODB_DB}")

        # Create indexes
        await db.users.create_index("username", unique=True)
        await db.users.create_index("email", unique=True)
        await db.cameras.create_index("name")
        await db.incidents.create_index([("timestamp", -1)])
        await db.incidents.create_index("camera_id")
        await db.notifications.create_index([("timestamp", -1)])
        await db.semantic_segments.create_index([("video_id", 1), ("start_sec", 1)])
        await db.semantic_segments.create_index("video_id")
        await db.semantic_videos.create_index("video_id", unique=True)
    except Exception as e:
        logger.error(f"[DB] MongoDB connection failed: {e}")
        raise


async def disconnect_db():
    global client
    if client:
        client.close()
        logger.info("MongoDB connection closed")


def get_db():
    return db
