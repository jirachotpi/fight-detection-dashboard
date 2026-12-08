"""Helpers for saving user uploads safely (type and size limits)."""
import os

import aiofiles
from fastapi import HTTPException, UploadFile

ALLOWED_VIDEO_EXTS = {".mp4", ".avi", ".mov", ".mkv", ".webm", ".m4v"}

_CHUNK = 1024 * 1024  # 1 MB


async def save_upload_with_limit(file: UploadFile, dest_path: str, max_mb: int) -> int:
    """Stream an upload to dest_path. Deletes the partial file and raises 413 if it exceeds max_mb.

    Returns the number of bytes written.
    """
    max_bytes = max_mb * 1024 * 1024
    written = 0
    try:
        async with aiofiles.open(dest_path, "wb") as out:
            while chunk := await file.read(_CHUNK):
                written += len(chunk)
                if written > max_bytes:
                    raise HTTPException(status_code=413, detail=f"ไฟล์ใหญ่เกินกำหนด (สูงสุด {max_mb} MB)")
                await out.write(chunk)
    except BaseException:
        if os.path.exists(dest_path):
            os.remove(dest_path)
        raise
    return written
