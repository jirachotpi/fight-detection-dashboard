"""
Camera Worker Process
รัน 1 process ต่อ 1 กล้อง — ป้องกัน crash ข้ามกัน
"""
import os
import sys
import time
import json
import logging
import signal
import threading
import httpx
from datetime import datetime, timezone

from camera_source import CameraSource
from detector import FightDetectionEngine

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger(__name__)


class CameraWorker:
    """
    Worker สำหรับกล้อง 1 ตัว
    - อ่านเฟรมจากกล้อง (RTSP/HTTP/Webcam/File)
    - ส่งเฟรมเข้า FightDetectionEngine
    - รายงาน event ไป Backend
    - รับ model reload signal จาก Redis
    """

    def __init__(self, camera_config: dict, engine_config: dict):
        self.camera_id = camera_config["id"]
        self.camera_config = camera_config
        self.engine_config = engine_config
        self.running = False
        self._stop_event = threading.Event()

        # Setup camera source
        self.source = CameraSource(
            source_type=camera_config["source_type"],
            source_url=camera_config["source_url"],
            camera_id=self.camera_id
        )

        # Setup AI engine
        self.engine = FightDetectionEngine(
            camera_id=self.camera_id,
            model_path=engine_config["model_path"],
            yolo_model_path=engine_config.get("yolo_model_path", "models/yolo11n-pose.pt"),
            conf_threshold=float(camera_config.get("threshold", 0.5)),
            api_url=engine_config["api_url"],
            api_key=engine_config["api_key"],
        )

        # Redis for model reload
        self._redis = None
        self._setup_redis()

        # Register signal handlers
        signal.signal(signal.SIGINT, self._handle_signal)
        signal.signal(signal.SIGTERM, self._handle_signal)

    def _setup_redis(self):
        """Setup Redis listener สำหรับ model reload"""
        redis_url = os.getenv("REDIS_URL", "redis://localhost:6379")
        try:
            import redis as sync_redis
            self._redis = sync_redis.Redis.from_url(redis_url, decode_responses=True)
            self._redis.ping()
            logger.info(f"[{self.camera_id}] Redis connected")
        except Exception as e:
            logger.warning(f"[{self.camera_id}] Redis not available: {e}")
            self._redis = None

    def _handle_signal(self, signum, frame):
        logger.info(f"[{self.camera_id}] Received signal {signum}, stopping...")
        self._stop_event.set()

    def _update_camera_status(self, status: str):
        """แจ้งสถานะกล้องไป Backend"""
        try:
            with httpx.Client(timeout=5.0) as client:
                client.post(
                    f"{self.engine_config['api_url']}/api/events/camera-status",
                    headers={"x-api-key": self.engine_config["api_key"]},
                    data={"camera_id": self.camera_id, "status": status}
                )
        except Exception:
            pass  # Non-critical

    def _check_model_reload(self):
        """เช็ค Redis ว่ามี model reload command ไหม"""
        if not self._redis:
            return
        try:
            msg = self._redis.lpop(f"cmd:model_reload:{self.camera_id}")
            if not msg:
                msg = self._redis.lpop("cmd:model_reload:all")
            if msg:
                cmd = json.loads(msg)
                new_path = cmd.get("model_path")
                if new_path and os.path.exists(new_path):
                    self.engine.reload_model(new_path)
        except Exception as e:
            logger.warning(f"[{self.camera_id}] Redis check error: {e}")

    def run(self):
        """Main loop"""
        logger.info(f"[{self.camera_id}] 🚀 Worker started")
        logger.info(f"[{self.camera_id}] Source: {self.camera_config['source_type']} → {self.camera_config['source_url']}")
        self.running = True
        self._update_camera_status("online")

        frame_count = 0
        fight_report_cooldown = 0  # frames before reporting again
        last_thumbnail = None

        try:
            for frame in self.source.frames(max_reconnect=20):
                if self._stop_event.is_set():
                    break

                frame_count += 1

                # Check model reload every 100 frames
                if frame_count % 100 == 0:
                    self._check_model_reload()

                # Process frame
                fight_events = self.engine.process_frame(frame)

                # Store last frame as potential thumbnail
                if frame_count % 10 == 0:
                    last_thumbnail = frame.copy()

                # Report fight event (with cooldown)
                if fight_events and fight_report_cooldown <= 0:
                    self.engine.report_event(fight_events, thumbnail=last_thumbnail)
                    fight_report_cooldown = 90  # ~3 sec at 30fps
                    logger.warning(f"[{self.camera_id}] 🚨 FIGHT detected! {fight_events}")

                if fight_report_cooldown > 0:
                    fight_report_cooldown -= 1

        except Exception as e:
            logger.error(f"[{self.camera_id}] Worker error: {e}", exc_info=True)
        finally:
            self.source.disconnect()
            self._update_camera_status("offline")
            logger.info(f"[{self.camera_id}] 👋 Worker stopped. Processed {frame_count} frames")


def main():
    """CLI entry point สำหรับรัน worker แบบ standalone"""
    import argparse
    parser = argparse.ArgumentParser(description="Fight Detection Camera Worker")
    parser.add_argument("--camera-id", required=True, help="Camera ID จาก database")
    parser.add_argument("--source-type", required=True,
                        choices=["rtsp", "http", "webcam", "file"],
                        help="ประเภท source")
    parser.add_argument("--source-url", required=True,
                        help="URL, path หรือ webcam index")
    parser.add_argument("--model", default="models/fight_detection_final_BiGRU_leatest.keras")
    parser.add_argument("--yolo", default="models/yolo11n-pose.pt")
    parser.add_argument("--threshold", type=float, default=0.5)
    parser.add_argument("--api-url", default=os.getenv("AI_BACKEND_URL", "http://localhost:8000"))
    parser.add_argument("--api-key", default=os.getenv("AI_API_KEY", ""))
    args = parser.parse_args()

    camera_config = {
        "id": args.camera_id,
        "source_type": args.source_type,
        "source_url": args.source_url,
        "threshold": args.threshold,
    }
    engine_config = {
        "model_path": args.model,
        "yolo_model_path": args.yolo,
        "api_url": args.api_url,
        "api_key": args.api_key,
    }

    worker = CameraWorker(camera_config, engine_config)
    worker.run()


if __name__ == "__main__":
    main()
