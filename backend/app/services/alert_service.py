import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.image import MIMEImage
from app.core.config import settings
import logging

logger = logging.getLogger(__name__)


async def send_fight_alert_email(incident: dict, thumbnail_bytes: bytes = None):
    """ส่ง Email แจ้งเตือนเมื่อตรวจพบการทะเลาะ"""
    if not settings.alert_email_list or not settings.SMTP_USER:
        logger.info("Email alert skipped (SMTP not configured)")
        return

    try:
        msg = MIMEMultipart("related")
        msg["Subject"] = f"🚨 แจ้งเตือน: ตรวจพบการทะเลาะวิวาท — {incident.get('camera_name', '')}"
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
              <h1 style="margin:0;font-size:22px">🚨 ตรวจพบการทะเลาะวิวาท!</h1>
              <p style="margin:8px 0 0;opacity:0.9">ระบบ AI เฝ้าระวัง CCTV</p>
            </div>
            <div style="padding:24px">
              <table style="width:100%;border-collapse:collapse">
                <tr>
                  <td style="padding:8px 0;color:#6b7280;width:120px">📷 กล้อง</td>
                  <td style="padding:8px 0;font-weight:600;color:#111827">{incident.get('camera_name', 'N/A')}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#6b7280">📍 สถานที่</td>
                  <td style="padding:8px 0;color:#111827">{incident.get('location', 'N/A')}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#6b7280">🕐 เวลา</td>
                  <td style="padding:8px 0;color:#111827">{incident.get('timestamp', 'N/A')}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0;color:#6b7280">⚠️ ความมั่นใจ</td>
                  <td style="padding:8px 0;font-weight:700;color:#dc2626;font-size:18px">{confidence_pct}</td>
                </tr>
              </table>

              {"<img src='cid:thumbnail' style='width:100%;border-radius:8px;margin:16px 0'/>" if has_thumb else ""}

              <div style="margin-top:24px;text-align:center">
                <a href="{incident_url}"
                   style="display:inline-block;background:#1d4ed8;color:white;padding:12px 32px;
                          border-radius:8px;text-decoration:none;font-weight:600;font-size:15px">
                  ดูรายละเอียดบน Dashboard →
                </a>
              </div>
            </div>
            <div style="padding:12px 24px;background:#f9fafb;text-align:center;color:#9ca3af;font-size:12px">
              Fight Detection System — แจ้งเตือนอัตโนมัติ
            </div>
          </div>
        </body>
        </html>
        """

        alternative = MIMEText(html_body, "html", "utf-8")
        msg.attach(alternative)

        if has_thumb:
            img = MIMEImage(thumbnail_bytes, name="thumbnail.jpg")
            img.add_header("Content-ID", "<thumbnail>")
            img.add_header("Content-Disposition", "inline", filename="thumbnail.jpg")
            msg.attach(img)

        with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)

        logger.info(f"✅ Alert email sent to {settings.alert_email_list}")

    except Exception as e:
        logger.error(f"❌ Failed to send alert email: {e}")
