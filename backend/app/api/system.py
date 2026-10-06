from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field
from typing import Optional, List
from app.core.database import get_db
from app.api.auth import get_current_user, require_admin
from app.services.alert_service import get_effective_smtp_settings, send_test_email
from datetime import datetime, timezone
import logging

logger = logging.getLogger(__name__)
router = APIRouter()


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
async def test_email(body: TestEmailRequest = TestEmailRequest(), current_user: dict = Depends(get_current_user)):
    """ทดสอบเชื่อมต่อเซิร์ฟเวอร์ SMTP และส่งอีเมลแจ้งเตือนตัวอย่าง"""
    ok, message = await send_test_email(body.recipient)
    if not ok:
        raise HTTPException(status_code=400, detail=message)
    return {"ok": True, "message": message}
