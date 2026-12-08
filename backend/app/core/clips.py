"""Evidence clip helpers: browser-playable H.264 MP4 files with time before AND after the alert."""
import asyncio
import logging
import os
import subprocess

import cv2
import numpy as np

logger = logging.getLogger(__name__)

# Seconds of video kept before the alert and recorded after it.
CLIP_PRE_SECONDS = float(os.getenv("CLIP_PRE_SECONDS", "5"))
CLIP_POST_SECONDS = float(os.getenv("CLIP_POST_SECONDS", "4"))


def _write_with_opencv(frames, path, fps) -> bool:
    """H.264 through OpenCV. Works with the Windows opencv wheel, usually not on Linux."""
    h, w = frames[0].shape[:2]
    for tag in ("avc1", "H264"):
        writer = cv2.VideoWriter(path, cv2.VideoWriter_fourcc(*tag), fps, (w, h))
        if writer.isOpened():
            for f in frames:
                writer.write(f)
            writer.release()
            if os.path.exists(path) and os.path.getsize(path) > 0:
                return True
        writer.release()
    return False


def _write_with_ffmpeg(frames, path, fps) -> bool:
    """H.264 through the ffmpeg binary shipped by the imageio-ffmpeg package."""
    try:
        import imageio_ffmpeg
    except ImportError:
        return False
    h, w = frames[0].shape[:2]
    w2, h2 = w - w % 2, h - h % 2  # yuv420p needs even sizes
    cmd = [
        imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w}x{h}", "-r", f"{fps:.3f}", "-i", "-",
        "-vf", f"crop={w2}:{h2}:0:0", "-c:v", "libx264", "-preset", "veryfast",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", path,
    ]
    try:
        proc = subprocess.run(cmd, input=b"".join(np.ascontiguousarray(f).tobytes() for f in frames),
                              capture_output=True, timeout=120)
        if proc.returncode != 0:
            logger.warning(f"ffmpeg clip encoding failed: {proc.stderr.decode(errors='ignore')[:300]}")
        return proc.returncode == 0 and os.path.exists(path)
    except Exception as e:
        logger.warning(f"ffmpeg clip encoding failed: {e}")
        return False


def write_clip(frames: list, path: str, fps: float) -> str:
    """Write frames to an MP4 that browsers can play. Returns the codec used."""
    if not frames:
        return "none"
    # All frames must have the same size for one video.
    h, w = frames[0].shape[:2]
    frames = [f if f.shape[:2] == (h, w) else cv2.resize(f, (w, h)) for f in frames]
    fps = max(1.0, float(fps))
    # ffmpeg/libx264 first: much smaller files (OpenCV's Windows encoder writes ~8 MB per 9 s).
    if _write_with_ffmpeg(frames, path, fps):
        return "h264"
    if _write_with_opencv(frames, path, fps):
        return "h264"
    logger.warning(
        "No H.264 encoder found: the clip is saved as mp4v, which most browsers cannot play. "
        "Install it with: pip install imageio-ffmpeg"
    )
    writer = cv2.VideoWriter(path, cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
    for f in frames:
        writer.write(f)
    writer.release()
    return "mp4v"


class ClipCollector:
    """Starts with the frames before the alert and keeps adding frames until the
    post-alert time is recorded (or the stream ends)."""

    def __init__(self, pre_frames, fps: float, post_seconds: float = CLIP_POST_SECONDS):
        self.frames = list(pre_frames)
        self.fps = max(1.0, float(fps))
        self.remaining = int(round(post_seconds * self.fps))
        self.done = asyncio.Event()
        if self.remaining <= 0:
            self.done.set()

    @property
    def expected_seconds(self) -> float:
        return round((len(self.frames) + max(self.remaining, 0)) / self.fps, 1)

    def add(self, frame):
        if self.done.is_set():
            return
        self.frames.append(frame)
        self.remaining -= 1
        if self.remaining <= 0:
            self.done.set()

    def finish(self):
        self.done.set()
