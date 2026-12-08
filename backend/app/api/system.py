from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from typing import Optional, List
from app.core.database import get_db
from app.core.config import settings
from app.api.auth import get_current_user, require_admin
from app.services.alert_service import get_effective_smtp_settings, send_test_email
from datetime import datetime, timezone
import logging
import os
import time
import shutil
import subprocess
import psutil

logger = logging.getLogger(__name__)
router = APIRouter()

_SERVER_START_TIME = time.time()


def _get_folder_metrics(folder_path: str) -> dict:
    if not os.path.exists(folder_path):
        return {"size_mb": 0.0, "file_count": 0}
    total_bytes = 0
    file_count = 0
    try:
        for entry in os.scandir(folder_path):
            if entry.is_file():
                try:
                    total_bytes += entry.stat().st_size
                    file_count += 1
                except OSError:
                    pass
    except OSError:
        pass
    return {
        "size_mb": round(total_bytes / (1024 * 1024), 2),
        "file_count": file_count
    }


def _get_gpu_metrics() -> dict:
    cuda_avail = False
    try:
        import torch
        cuda_avail = torch.cuda.is_available()
    except Exception:
        pass

    gpu_name = "N/A"
    vram_total_mb = 0.0
    vram_used_mb = 0.0
    gpu_util_percent = 0.0

    # ตรวจสอบการใช้งานการ์ดจอจริงจาก nvidia-smi
    try:
        res = subprocess.run(
            ["nvidia-smi", "--query-gpu=name,memory.total,memory.used,utilization.gpu", "--format=csv,noheader,nounits"],
            capture_output=True,
            text=True,
            timeout=2
        )
        if res.returncode == 0:
            lines = res.stdout.strip().split("\n")
            if lines and lines[0]:
                parts = [p.strip() for p in lines[0].split(",")]
                if len(parts) >= 3:
                    gpu_name = parts[0]
                    vram_total_mb = float(parts[1])
                    vram_used_mb = float(parts[2])
                    gpu_util_percent = float(parts[3]) if len(parts) > 3 else 0.0
    except Exception:
        pass

    if gpu_name == "N/A" and cuda_avail:
        try:
            import torch
            gpu_name = torch.cuda.get_device_name(0)
            vram_total_mb = round(torch.cuda.get_device_properties(0).total_memory / (1024 * 1024), 1)
            vram_used_mb = round(torch.cuda.memory_allocated(0) / (1024 * 1024), 1)
        except Exception:
            pass

    has_gpu = (gpu_name != "N/A" and vram_total_mb > 0) or cuda_avail
    vram_percent = round((vram_used_mb / vram_total_mb) * 100, 1) if vram_total_mb > 0 else 0.0

    return {
        "is_available": has_gpu,
        "name": gpu_name if has_gpu else "CPU Mode (No Dedicated GPU)",
        "vram_total_gb": round(vram_total_mb / 1024, 2) if has_gpu else 0.0,
        "vram_used_gb": round(vram_used_mb / 1024, 2) if has_gpu else 0.0,
        "vram_percent": vram_percent,
        "gpu_utilization_percent": gpu_util_percent,
        "status": "online" if has_gpu else "cpu_mode"
    }


def _format_uptime(seconds: int) -> str:
    hours = seconds // 3600
    minutes = (seconds % 3600) // 60
    secs = seconds % 60
    if hours > 0:
        return f"{hours}h {minutes}m {secs}s"
    elif minutes > 0:
        return f"{minutes}m {secs}s"
    return f"{secs}s"


class SMTPSettingsUpdate(BaseModel):
    smtp_host: Optional[str] = "smtp.gmail.com"
    smtp_port: Optional[int] = 465
    smtp_user: Optional[str] = ""
    smtp_password: Optional[str] = None
    smtp_from: Optional[str] = ""
    alert_emails: Optional[List[str]] = Field(default_factory=list)
    dashboard_url: Optional[str] = "http://localhost:3000"
    is_enabled: Optional[bool] = True


class TestEmailRequest(BaseModel):
    recipient: Optional[str] = None


@router.get("/settings")
async def get_settings(current_user: dict = Depends(get_current_user)):
    """ดึงการตั้งค่าระบบและ Email Alert ปัจจุบัน (ซ่อนรหัสผ่านจริงเพื่อความปลอดภัย)"""
    smtp_cfg = await get_effective_smtp_settings()
    has_password = bool(smtp_cfg.get("smtp_password"))
    
    return {
        "smtp_host": smtp_cfg.get("smtp_host", "smtp.gmail.com"),
        "smtp_port": smtp_cfg.get("smtp_port", 465),
        "smtp_user": smtp_cfg.get("smtp_user", ""),
        "smtp_from": smtp_cfg.get("smtp_from", ""),
        "alert_emails": smtp_cfg.get("alert_emails", []),
        "has_password": has_password,
        "dashboard_url": smtp_cfg.get("dashboard_url", "http://localhost:3000"),
        "is_enabled": smtp_cfg.get("is_enabled", True)
    }


@router.put("/settings")
async def update_settings(data: SMTPSettingsUpdate, admin: dict = Depends(require_admin)):
    """บันทึกการตั้งค่าระบบและ Email Alert ลงในฐานข้อมูล MongoDB โดยตรง"""
    db = get_db()
    existing_doc = await db.system_settings.find_one({"_id": "smtp_config"})
    existing_password = existing_doc.get("smtp_password", "") if existing_doc else ""

    # ถ้ารหัสผ่านใหม่ถูกส่งมาและไม่ว่าง ให้ใช้อันใหม่ มิฉะนั้นคงรหัสผ่านเดิมไว้
    effective_password = data.smtp_password if (data.smtp_password is not None and data.smtp_password.strip() != "") else existing_password

    # จัดการรายชื่ออีเมล (Trim Whitespaces)
    clean_emails = [e.strip() for e in data.alert_emails if e and e.strip()]

    doc = {
        "smtp_host": data.smtp_host or "smtp.gmail.com",
        "smtp_port": data.smtp_port or 465,
        "smtp_user": data.smtp_user or "",
        "smtp_password": effective_password,
        "smtp_from": data.smtp_from or data.smtp_user or "",
        "alert_emails": clean_emails,
        "dashboard_url": data.dashboard_url or "http://localhost:3000",
        "is_enabled": data.is_enabled if data.is_enabled is not None else True,
        "updated_at": datetime.now(timezone.utc),
        "updated_by": admin.get("username", "admin")
    }

    await db.system_settings.update_one(
        {"_id": "smtp_config"},
        {"$set": doc},
        upsert=True
    )

    logger.info(f"System settings updated by {admin.get('username')}: Host={doc['smtp_host']}, User={doc['smtp_user']}")

    return {
        "ok": True,
        "message": "บันทึกการตั้งค่าระบบสำเร็จแล้ว",
        "settings": {
            "smtp_host": doc["smtp_host"],
            "smtp_port": doc["smtp_port"],
            "smtp_user": doc["smtp_user"],
            "smtp_from": doc["smtp_from"],
            "alert_emails": doc["alert_emails"],
            "has_password": bool(effective_password),
            "dashboard_url": doc["dashboard_url"],
            "is_enabled": doc["is_enabled"]
        }
    }


@router.post("/test-email")
async def test_email(body: TestEmailRequest = TestEmailRequest(), current_user: dict = Depends(require_admin)):
    """ทดสอบเชื่อมต่อเซิร์ฟเวอร์ SMTP และส่งอีเมลแจ้งเตือนตัวอย่าง"""
    ok, message = await send_test_email(body.recipient)
    if not ok:
        raise HTTPException(status_code=400, detail=message)
    return {"ok": True, "message": message}


@router.get("/health")
async def get_system_health(current_user: dict = Depends(get_current_user)):
    """
    ดึงข้อมูล Telemetry สุขภาพระบบและฮาร์ดแวร์แบบ Real-Time:
    - CPU Utilization, Cores
    - Memory (RAM) Total, Used, Free, Percent
    - GPU Status, Model Name, VRAM Total, VRAM Used, Utilization
    - Storage Disk Total, Used, Free, Percent, Clips Storage Size
    - AI Engine Status, Active Model, Keypoint Model, Compute Device, Estimated Latency
    - Video Streaming Throughput & Active Sessions
    - System Uptime & Database Status
    """
    db = get_db()

    # 1. CPU & RAM
    cpu_percent = psutil.cpu_percent(interval=None)
    cpu_logical = psutil.cpu_count(logical=True) or 1
    cpu_physical = psutil.cpu_count(logical=False) or 1

    mem = psutil.virtual_memory()
    mem_total_gb = round(mem.total / (1024 ** 3), 2)
    mem_used_gb = round(mem.used / (1024 ** 3), 2)
    mem_free_gb = round(mem.available / (1024 ** 3), 2)
    mem_percent = mem.percent

    # 2. GPU
    gpu_metrics = _get_gpu_metrics()

    # 3. Disk Storage
    try:
        disk = shutil.disk_usage(os.getcwd())
        disk_total_gb = round(disk.total / (1024 ** 3), 2)
        disk_used_gb = round(disk.used / (1024 ** 3), 2)
        disk_free_gb = round(disk.free / (1024 ** 3), 2)
        disk_percent = round((disk.used / disk.total) * 100, 1)
    except Exception:
        disk_total_gb, disk_used_gb, disk_free_gb, disk_percent = 0.0, 0.0, 0.0, 0.0

    # 4. Storage specific directories (Clips & Thumbnails)
    clips_stats = _get_folder_metrics(settings.CLIPS_DIR)
    thumbs_stats = _get_folder_metrics(settings.THUMBNAILS_DIR)

    # 5. AI Engine details
    active_model_doc = await db.ai_models.find_one({"is_active": True})
    active_model_name = active_model_doc.get("display_name", "BiGRU BEST_NOW2 (GPU PyTorch)") if active_model_doc else "BiGRU BEST_NOW2 (GPU PyTorch)"
    active_model_arch = active_model_doc.get("architecture", "BiGRU (PyTorch GPU)") if active_model_doc else "BiGRU (PyTorch GPU)"
    active_model_file = active_model_doc.get("filename", "fight_detection_final_BiGRU_BEST_NOW2_gpu.pt") if active_model_doc else "fight_detection_final_BiGRU_BEST_NOW2_gpu.pt"

    is_gpu = gpu_metrics["is_available"]

    from app.api.stream import _active_stream_cancellations, _engines_cache
    active_stream_count = len(_active_stream_cancellations)
    cached_engines_count = len(_engines_cache)

    # Real per-frame processing time (YOLO + tracking + BiGRU), measured by the engines
    # that processed frames recently. None until a stream or camera has run.
    frame_times = [t for eng in list(_engines_cache.values()) for t in getattr(eng, "frame_times_ms", [])]
    measured_latency = round(sum(frame_times) / len(frame_times), 1) if frame_times else None
    measured_fps = round(1000.0 / measured_latency, 1) if measured_latency else None

    # 6. Cameras Online / Total
    total_cameras = await db.cameras.count_documents({})
    online_cameras = await db.cameras.count_documents({"status": "online"})

    # 7. Uptime
    uptime_sec = int(time.time() - _SERVER_START_TIME)

    return {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "cpu": {
            "percent": cpu_percent,
            "logical_cores": cpu_logical,
            "physical_cores": cpu_physical
        },
        "memory": {
            "total_gb": mem_total_gb,
            "used_gb": mem_used_gb,
            "free_gb": mem_free_gb,
            "percent": mem_percent
        },
        "gpu": gpu_metrics,
        "storage": {
            "total_gb": disk_total_gb,
            "used_gb": disk_used_gb,
            "free_gb": disk_free_gb,
            "percent": disk_percent,
            "clips_size_mb": clips_stats["size_mb"],
            "clips_count": clips_stats["file_count"],
            "thumbnails_size_mb": thumbs_stats["size_mb"],
            "thumbnails_count": thumbs_stats["file_count"]
        },
        "ai_engine": {
            "status": "operational",
            "active_model_name": active_model_name,
            "active_model_arch": active_model_arch,
            "active_model_filename": active_model_file,
            "pose_model": "YOLO11n-Pose (17 Keypoints)",
            "tracker": "ByteTrack",
            "device": f"CUDA ({gpu_metrics['name']})" if is_gpu else "CPU",
            "estimated_latency_ms": measured_latency,
            "latency_source": "measured" if measured_latency is not None else "no_frames_yet",
            "cached_engines": cached_engines_count
        },
        "streaming": {
            "active_sessions": active_stream_count,
            "target_fps": 30,
            "pipeline_fps": measured_fps,
            "cameras_online": online_cameras,
            "cameras_total": total_cameras
        },
        "system": {
            "uptime_seconds": uptime_sec,
            "uptime_formatted": _format_uptime(uptime_sec),
            "db_status": "connected"
        }
    }
