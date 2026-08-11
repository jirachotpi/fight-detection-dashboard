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

    try:
        if redis:
            # ใช้ Redis Pub/Sub ถ้ามี
            pubsub = redis.pubsub()
            await pubsub.subscribe("fight_events", "camera_status")

            async def redis_listener():
                """C-01 Fix: ส่งข้อความเฉพาะ client ของตัวเอง ไม่ใช่ broadcast ทุกคน"""
                async for message in pubsub.listen():
                    if message["type"] == "message":
                        try:
                            data = json.loads(message["data"])
                            # แก้ไข: ส่งเฉพาะ client นี้ แทนที่จะ broadcast ทั้งหมด
                            await manager.send_personal(websocket, data)
                        except Exception as e:
                            logger.error(f"WS send error: {e}")

            listener_task = asyncio.create_task(redis_listener())

            try:
                # Keep connection alive with heartbeat
                while True:
                    await asyncio.sleep(30)
                    await websocket.send_text(json.dumps({"type": "ping"}))
            except WebSocketDisconnect:
                pass
            finally:
                listener_task.cancel()
                await pubsub.unsubscribe()
        else:
            # ถ้าไม่มี Redis - ใช้ long polling แทน
            while True:
                await asyncio.sleep(30)
                await websocket.send_text(json.dumps({"type": "ping"}))

    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(websocket)


async def notify_fight_event(event: dict):
    """เรียกจาก events API เพื่อ broadcast ไปยัง WebSocket clients"""
    await manager.broadcast(event)
