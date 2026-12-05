import smtplib
import asyncio
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.image import MIMEImage
from email.utils import formataddr
from email.header import Header
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)


def _build_from_header(smtp_cfg: dict) -> str:
    """สร้าง From Header ที่รองรับทั้ง Display Name ภาษาไทยและ Email Address ตามมาตรฐาน RFC 5322"""
    user_email = smtp_cfg.get("smtp_user", "")
    from_val = (smtp_cfg.get("smtp_from") or "").strip()

    if not from_val:
        return user_email

    # กรณีผู้ใช้กรอกเป็น "Name <email@domain.com>"
    if "<" in from_val and ">" in from_val:
        name_part = from_val[:from_val.index("<")].strip().strip('"\'')
        email_part = from_val[from_val.index("<")+1:from_val.index(">")].strip()
        if name_part:
            return formataddr((str(Header(name_part, "utf-8")), email_part))
        return email_part
    elif "@" in from_val:
        # กรณีระบุเป็นอีเมลล้วนๆ
        return from_val
    else:
        # กรณีระบุเป็นชื่ออย่างเดียว เช่น "ระบบแจ้งเตือน AI CCTV"
        return formataddr((str(Header(from_val, "utf-8")), user_email))



async def get_effective_smtp_settings() -> dict:
    """ดึงการตั้งค่า SMTP จาก MongoDB (system_settings) โดย fallback ไปที่ .env หากยังไม่มีการตั้งค่าบนเว็บ"""
    from app.core.database import get_db
    try:
        db = get_db()
        doc = await db.system_settings.find_one({"_id": "smtp_config"})
        if doc:
            alert_emails = doc.get("alert_emails", [])
            if isinstance(alert_emails, str):
                alert_emails = [e.strip() for e in alert_emails.split(",") if e.strip()]
            return {
                "smtp_host": doc.get("smtp_host") or settings.SMTP_HOST or "smtp.gmail.com",
                "smtp_port": int(doc.get("smtp_port") or settings.SMTP_PORT or 465),
                "smtp_user": doc.get("smtp_user") or settings.SMTP_USER or "",
                "smtp_password": doc.get("smtp_password") or settings.SMTP_PASSWORD or "",
                "smtp_from": doc.get("smtp_from") or doc.get("smtp_user") or settings.SMTP_FROM or settings.SMTP_USER or "",
                "alert_emails": alert_emails,
                "dashboard_url": doc.get("dashboard_url") or settings.DASHBOARD_URL or "http://localhost:3000",
                "is_enabled": bool(doc.get("is_enabled", True))
            }
    except Exception as e:
        logger.warning(f"Could not load dynamic smtp settings from DB: {e}")

    # Fallback to .env settings
    return {
        "smtp_host": settings.SMTP_HOST or "smtp.gmail.com",
        "smtp_port": int(settings.SMTP_PORT or 465),
        "smtp_user": settings.SMTP_USER or "",
        "smtp_password": settings.SMTP_PASSWORD or "",
        "smtp_from": settings.SMTP_FROM or settings.SMTP_USER or "",
        "alert_emails": settings.alert_email_list,
        "dashboard_url": settings.DASHBOARD_URL or "http://localhost:3000",
        "is_enabled": bool(settings.SMTP_USER and settings.alert_email_list)
    }


def _send_email_sync(smtp_cfg: dict, msg: MIMEMultipart):
    """ส่งอีเมลแบบ Synchronous รองรับทั้ง Port 465 (SSL) และ 587 (TLS/STARTTLS)"""
    host = smtp_cfg.get("smtp_host", "smtp.gmail.com")
    port = int(smtp_cfg.get("smtp_port", 465))
    user = smtp_cfg.get("smtp_user", "")
    password = smtp_cfg.get("smtp_password", "")

    if port == 465:
        with smtplib.SMTP_SSL(host, port, timeout=12) as server:
            if user and password:
                server.login(user, password)
            server.send_message(msg)
    else:
        with smtplib.SMTP(host, port, timeout=12) as server:
            try:
                server.starttls()
            except Exception:
                pass
            if user and password:
                server.login(user, password)
            server.send_message(msg)


async def send_fight_alert_email(incident: dict, thumbnail_bytes: bytes = None) -> bool:
    """ส่ง Email แจ้งเตือนเมื่อตรวจพบการทะเลาะวิวาท"""
    smtp_cfg = await get_effective_smtp_settings()
    if not smtp_cfg.get("is_enabled") or not smtp_cfg.get("alert_emails") or not smtp_cfg.get("smtp_user") or not smtp_cfg.get("smtp_password"):
        logger.info("Email alert skipped (SMTP not configured or disabled)")
        return False

    try:
        msg = MIMEMultipart("related")
        msg["Subject"] = f"[แจ้งเตือน] ตรวจพบการทะเลาะวิวาท — {incident.get('camera_name', '')}"
        msg["From"] = _build_from_header(smtp_cfg)
        msg["To"] = ", ".join(smtp_cfg["alert_emails"])

        confidence_pct = f"{incident.get('confidence', 0) * 100:.1f}%"
        dashboard_url = smtp_cfg.get("dashboard_url", "http://localhost:3000")
        incident_url = f"{dashboard_url}/incidents/{incident.get('id', '')}"
        has_thumb = bool(thumbnail_bytes)

        html_body = f"""
        <html>
        <body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,sans-serif">
          <div style="max-width:600px;margin:20px auto;background:white;border-radius:12px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.1)">
            <div style="background:linear-gradient(135deg,#dc2626,#991b1b);padding:24px;color:white">
              <h1 style="margin:0;font-size:22px">ตรวจพบการทะเลาะวิวาท!</h1>
              <p style="margin:8px 0 0;opacity:0.9">ระบบ AI เฝ้าระวัง CCTV</p>
            </div>
            <div style="padding:24px">
              <table style="width:100%;border-collapse:collapse">
                <tr>
                  <td style="padding:8px 0;color:#6b7280;width:120px">กล้อง</td>
                  <td style="padding:8px 0;font-weight:600;color:#111827">{incident.get('camera_name', 'N/A')}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#6b7280">สถานที่</td>
                  <td style="padding:8px 0;color:#111827">{incident.get('location', 'N/A')}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#6b7280">เวลา</td>
                  <td style="padding:8px 0;color:#111827">{incident.get('timestamp', 'N/A')}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#6b7280">ความมั่นใจ</td>
                  <td style="padding:8px 0;font-weight:700;color:#dc2626;font-size:18px">{confidence_pct}</td>
                </tr>
              </table>

              {"<img src='cid:thumbnail' style='width:100%;border-radius:8px;margin:16px 0'/>" if has_thumb else ""}

              <div style="text-align:center;margin-top:24px">
                <a href="{incident_url}" style="background:#dc2626;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block">
                  ดูรายละเอียดในระบบ Dashboard
                </a>
              </div>
            </div>
          </div>
        </body>
        </html>
        """
        msg.attach(MIMEText(html_body, "html", "utf-8"))

        if has_thumb:
            img = MIMEImage(thumbnail_bytes)
            img.add_header("Content-ID", "<thumbnail>")
            img.add_header("Content-Disposition", "inline", filename="thumbnail.jpg")
            msg.attach(img)

        await asyncio.to_thread(_send_email_sync, smtp_cfg, msg)
        logger.info(f"Alert email sent to {smtp_cfg['alert_emails']}")
        return True
    except Exception as e:
        logger.error(f"Failed to send alert email: {e}")
        return False


async def send_test_email(test_recipient: str = None) -> tuple[bool, str]:
    """ทดสอบเชื่อมต่อ SMTP และส่งอีเมลทดสอบ"""
    smtp_cfg = await get_effective_smtp_settings()
    recipient = test_recipient or (smtp_cfg["alert_emails"][0] if smtp_cfg["alert_emails"] else smtp_cfg["smtp_user"])
    if not recipient:
        return False, "ไม่พบอีเมลผู้รับ กรุณาระบุอีเมลปลายทาง"
    if not smtp_cfg.get("smtp_user") or not smtp_cfg.get("smtp_password"):
        return False, "กรุณากรอกอีเมลผู้ส่ง (Username) และรหัสผ่าน App Password ก่อนทดสอบ"

    msg = MIMEMultipart()
    msg["Subject"] = "[ทดสอบ] ระบบแจ้งเตือน AI Fight Detection (Test Notification)"
    msg["From"] = _build_from_header(smtp_cfg)
    msg["To"] = recipient

    body = f"""
    <html>
    <body style="font-family:Arial,sans-serif;background:#f8fafc;padding:24px;margin:0;">
      <div style="max-width:550px;margin:auto;background:#ffffff;border-radius:12px;padding:24px;border:1px solid #e2e8f0;box-shadow:0 4px 6px rgba(0,0,0,0.05);">
        <h2 style="color:#059669;margin-top:0;display:flex;align-items:center;">เชื่อมต่อระบบแจ้งเตือนสำเร็จ</h2>
        <p style="color:#334155;font-size:14px;line-height:1.6;">
          อีเมลนี้ถูกส่งจากการทดสอบระบบเฝ้าระวัง CCTV ตรวจจับการทะเลาะวิวาทผ่านหน้า Web Dashboard
        </p>
        <div style="background:#f1f5f9;padding:16px;border-radius:8px;font-size:13px;font-family:monospace;color:#334155;line-height:1.7;">
          <strong>รายละเอียดการเชื่อมต่อ:</strong><br/>
          • SMTP Server: {smtp_cfg['smtp_host']}:{smtp_cfg['smtp_port']}<br/>
          • Sender: {smtp_cfg['smtp_user']}<br/>
          • Recipient: {recipient}<br/>
          • Status: Connected & Verified Successfully
        </div>
        <p style="color:#64748b;font-size:12px;margin-top:20px;border-top:1px solid #e2e8f0;padding-top:12px;">
          ระบบพร้อมส่งการแจ้งเตือนพร้อมรูปถ่าย Snapshot อัตโนมัติเมื่อ AI ตรวจพบเหตุการณ์ต่อสู้
        </p>
      </div>
    </body>
    </html>
    """
    msg.attach(MIMEText(body, "html", "utf-8"))

    try:
        await asyncio.to_thread(_send_email_sync, smtp_cfg, msg)
        return True, f"ส่งอีเมลทดสอบไปยัง {recipient} สำเร็จเรียบร้อยแล้ว!"
    except smtplib.SMTPAuthenticationError:
        return False, "เข้าสู่ระบบ SMTP ล้มเหลว: Username หรือ App Password ไม่ถูกต้อง (สำหรับ Gmail โปรดสร้าง App Password 16 หลัก)"
    except smtplib.SMTPConnectError:
        return False, f"ไม่สามารถเชื่อมต่อ SMTP Server {smtp_cfg['smtp_host']}:{smtp_cfg['smtp_port']} ได้ กรุณาตรวจสอบ Host/Port และอินเทอร์เน็ต"
    except Exception as e:
        return False, f"เกิดข้อผิดพลาดในการส่งอีเมล: {str(e)}"
