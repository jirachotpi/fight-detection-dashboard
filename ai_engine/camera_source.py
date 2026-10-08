"""
Camera Source Handler
รองรับ: RTSP, HTTP stream, Webcam (index), Video file
"""
import cv2
import os
import time
import logging
from typing import Optional, Generator
import numpy as np

logger = logging.getLogger(__name__)


class CameraSource:
    """
    Unified camera source ที่รองรับทุก protocol

    ตัวอย่างการใช้งาน:
        # RTSP (IP Camera)
        cam = CameraSource("rtsp", "rtsp://192.168.1.100:554/stream", "cam1")

        # HTTP Stream (MJPEG)
        cam = CameraSource("http", "http://192.168.1.100:8080/video", "cam2")

        # Webcam (index)
        cam = CameraSource("webcam", "0", "cam3")  # "0" = first webcam

        # Video file (for testing)
        cam = CameraSource("file", "/path/to/video.mp4", "test")
    """

    def __init__(self, source_type: str, source_url: str, camera_id: str = ""):
        self.source_type = source_type.lower()
        self.source_url = source_url
        self.camera_id = camera_id
        self.cap: Optional[cv2.VideoCapture] = None
        self._reconnect_delay = 5  # seconds

    def _build_capture_source(self):
        """แปลง source_url เป็น argument สำหรับ cv2.VideoCapture"""
        if self.source_type == "webcam":
            # Webcam: source_url = "0", "1", etc.
            try:
                return int(self.source_url)
            except ValueError:
                return self.source_url

        elif self.source_type == "rtsp":
            # RTSP: เพิ่ม options สำหรับ stability
            # ใช้ TCP แทน UDP เพื่อลด packet loss
            return self.source_url

        elif self.source_type == "http":
            # HTTP MJPEG stream
            return self.source_url

        elif self.source_type == "file":
            return self.source_url

        else:
            raise ValueError(f"Unsupported source type: {self.source_type}")

    def connect(self) -> bool:
        """เชื่อมต่อกล้อง"""
        src = self._build_capture_source()

        if self.source_type == "rtsp":
            # ตั้ง RTSP transport เป็น TCP
            os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = "rtsp_transport;tcp"
            self.cap = cv2.VideoCapture(src, cv2.CAP_FFMPEG)
            self.cap.set(cv2.CAP_PROP_BUFFERSIZE, 2)
        elif self.source_type == "webcam":
            self.cap = cv2.VideoCapture(src)
            self.cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
        else:
            self.cap = cv2.VideoCapture(src)

        if self.cap.isOpened():
            w = int(self.cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            h = int(self.cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            fps = self.cap.get(cv2.CAP_PROP_FPS)
            logger.info(f"[{self.camera_id}] [SOURCE] Connected {self.source_type}: {w}x{h} @ {fps:.1f}fps")
            return True
        else:
            logger.error(f"[{self.camera_id}] [SOURCE] Cannot connect to {self.source_type}: {self.source_url}")
            return False

    def disconnect(self):
        if self.cap:
            self.cap.release()
            self.cap = None
        logger.info(f"[{self.camera_id}] Disconnected")

    def read_frame(self) -> tuple[bool, Optional[np.ndarray]]:
        """อ่าน 1 เฟรม"""
        if self.cap is None or not self.cap.isOpened():
            return False, None
        ret, frame = self.cap.read()
        return ret, frame

    def is_file_source(self) -> bool:
        return self.source_type == "file"

    def frames(self, max_reconnect: int = 10) -> Generator[np.ndarray, None, None]:
        """
        Generator: yield frames ต่อเนื่อง พร้อม auto-reconnect
        สำหรับ video file จะหยุดเมื่อจบ file
        """
        reconnect_count = 0

        while True:
            if self.cap is None or not self.cap.isOpened():
                if not self.connect():
                    if self.is_file_source():
                        logger.error(f"[{self.camera_id}] Cannot open file")
                        return
                    reconnect_count += 1
                    if max_reconnect > 0 and reconnect_count > max_reconnect:
                        logger.error(f"[{self.camera_id}] Max reconnect attempts reached")
                        return
                    logger.info(f"[{self.camera_id}] Retry in {self._reconnect_delay}s... ({reconnect_count})")
                    time.sleep(self._reconnect_delay)
                    continue
                reconnect_count = 0

            ret, frame = self.read_frame()

            if not ret:
                if self.is_file_source():
                    logger.info(f"[{self.camera_id}] Video file ended")
                    return
                logger.warning(f"[{self.camera_id}] Frame read failed, reconnecting...")
                self.disconnect()
                time.sleep(self._reconnect_delay)
                continue

            yield frame

    @staticmethod
    def list_webcams(max_check: int = 5) -> list[int]:
        """ตรวจหา webcam ที่มีในระบบ"""
        available = []
        for i in range(max_check):
            cap = cv2.VideoCapture(i)
            if cap.isOpened():
                available.append(i)
                cap.release()
        return available
