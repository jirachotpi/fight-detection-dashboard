import redis.asyncio as aioredis
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)

redis_client: aioredis.Redis = None


async def connect_redis():
    global redis_client
    try:
        redis_client = await aioredis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
            socket_connect_timeout=0.5,
            socket_timeout=0.5
        )
        await redis_client.ping()
        logger.info("[REDIS] Connected to Redis")
    except Exception as e:
        logger.warning(f"[REDIS] Connection failed: {e} (alerts/realtime will use in-memory fallback)")
        redis_client = None


async def disconnect_redis():
    global redis_client
    if redis_client:
        await redis_client.aclose()


def get_redis() -> aioredis.Redis:
    return redis_client
