from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from app.core.security import decode_token
from app.core.redis import get_redis
import asyncio, json, logging

logger = logging.getLogger(__name__)
router = APIRouter()

# In-memory connection manager (แทน Redis ถ้า Redis ไม่พร้อม)
class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"WS connected. Total: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        logger.info(f"WS disconnected. Total: {len(self.active_connections)}")

    async def broadcast(self, message: dict):
        """ส่ง message ไปยัง clients ทุกคนที่เชื่อมต่ออยู่"""
        if not self.active_connections:
            return
        data = json.dumps(message, ensure_ascii=False, default=str)
        dead = []
        for ws in self.active_connections:
            try:
                await ws.send_text(data)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)

    async def send_personal(self, websocket: WebSocket, message: dict):
        """ส่ง message ไปยัง client เฉพาะตัว"""
        data = json.dumps(message, ensure_ascii=False, default=str)
        try:
            await websocket.send_text(data)
        except Exception:
            self.disconnect(websocket)


manager = ConnectionManager()


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str = Query(...)):
    # Authenticate via JWT token in query param
    payload = decode_token(token)
    if not payload:
        await websocket.close(code=4001, reason="Unauthorized")
        return

    await manager.connect(websocket)

    redis = get_redis()
    pubsub = None
    listener_task = None

    try:
        if redis:
            try:
                pubsub = redis.pubsub()
                await pubsub.subscribe("fight_events", "camera_status")

                async def redis_listener():
                    """ส่งข้อความเฉพาะ client ที่เชื่อมต่อกับ socket นี้"""
                    try:
                        async for message in pubsub.listen():
                            if message.get("type") == "message":
                                try:
                                    raw_data = message.get("data")
                                    data = json.loads(raw_data) if isinstance(raw_data, (str, bytes)) else raw_data
                                    await manager.send_personal(websocket, data)
                                except Exception as e:
                                    logger.debug(f"WS parse error: {e}")
                    except (asyncio.CancelledError, Exception):
                        pass

                listener_task = asyncio.create_task(redis_listener())
            except Exception as re:
                logger.warning(f"[WS] Redis PubSub unavailable, falling back to local memory: {re}")
                pubsub = None

        # Keep connection alive with heartbeat ping
        while True:
            await asyncio.sleep(30)
            await websocket.send_text(json.dumps({"type": "ping"}))

    except WebSocketDisconnect:
        pass
    except Exception as e:
        logger.error(f"[WS] Connection error: {e}")
    finally:
        if listener_task and not listener_task.done():
            listener_task.cancel()
        if pubsub:
            try:
                await pubsub.unsubscribe()
                await pubsub.close()
            except Exception:
                pass
        manager.disconnect(websocket)


async def notify_fight_event(event: dict):
    """ส่งแจ้งเตือนเหตุการณ์ไปยัง WebSocket clients รองรับทั้ง Redis Pub/Sub และ Local Manager"""
    redis = get_redis()
    published_via_redis = False
    if redis:
        try:
            await redis.publish("fight_events", json.dumps(event, ensure_ascii=False, default=str))
            published_via_redis = True
        except Exception as e:
            logger.warning(f"[WS] Redis publish failed, falling back to local broadcast: {e}")

    if not published_via_redis:
        await manager.broadcast(event)
