import smtplib
import asyncio
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.image import MIMEImage
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)


async def send_fight_alert_email(incident: dict, thumbnail_bytes: bytes = None) -> bool:
    """ส่ง Email แจ้งเตือนเมื่อตรวจพบการทะเลาะ"""
    if not settings.alert_email_list or not settings.SMTP_USER or not settings.SMTP_HOST:
        logger.info("Email alert skipped (SMTP not configured)")
        return False

    try:
        msg = MIMEMultipart("related")
        msg["Subject"] = f"แจ้งเตือน: ตรวจพบการทะเลาะวิวาท — {incident.get('camera_name', '')}"
        msg["From"] = settings.SMTP_FROM
        msg["To"] = ", ".join(settings.alert_email_list)

        confidence_pct = f"{incident.get('confidence', 0) * 100:.1f}%"
        incident_url = f"{settings.DASHBOARD_URL}/incidents/{incident.get('id', '')}"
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

        # H-03 Fix: ใช้ asyncio.to_thread เพื่อไม่ให้ block event loop
        def _send_email_sync():
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
                if settings.SMTP_TLS:
                    server.starttls()
                if settings.SMTP_USER:
                    server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                server.send_message(msg)

        await asyncio.to_thread(_send_email_sync)

        logger.info(f"Alert email sent to {settings.alert_email_list}")
        return True
    except Exception as e:
        logger.error(f"Failed to send alert email: {e}")
        return False

