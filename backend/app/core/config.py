from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List
import logging
import secrets

logger = logging.getLogger(__name__)

# Values that were once committed to the public repository. They must never be
# accepted as real secrets, even if someone copies them into a .env file.
_PUBLICLY_KNOWN_SECRETS = {
    "fight-detection-production-secret-key-32chars-fallback",
    "fight-detection-internal-ai-engine-key",
    # placeholders from .env.example
    "CHANGE-THIS-TO-A-RANDOM-SECRET-KEY-MIN-32-CHARS",
    "CHANGE-THIS-TO-A-RANDOM-KEY",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "backend/.env", "../.env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore"
    )

    # MongoDB
    MONGODB_URL: str = "mongodb://localhost:27017"
    MONGODB_DB: str = "fight_detection"

    # Redis
    REDIS_URL: str = "redis://localhost:6379"

    # JWT — must come from the environment (.env). If missing, a random
    # secret is generated at startup (sessions then end when the server restarts).
    JWT_SECRET: str = ""
    JWT_EXPIRE_HOURS: int = 24

    # Initial admin password, used only to create the first admin account
    # (or to replace the old built-in default password on startup).
    ADMIN_PASSWORD: str = ""

    # Upload limits (MB)
    MAX_VIDEO_UPLOAD_MB: int = 1024
    MAX_MODEL_UPLOAD_MB: int = 200

    # CORS
    ALLOWED_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Email / SMTP
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 465
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    ALERT_EMAILS: str = ""  # comma-separated

    # Dashboard
    DASHBOARD_URL: str = "http://localhost:3000"

    # AI Engine API Key — must come from the environment. If missing, the
    # /api/events endpoints reject every request.
    AI_ENGINE_API_KEY: str = ""

    # Storage
    CLIPS_DIR: str = "./clips"
    THUMBNAILS_DIR: str = "./thumbnails"
    UPLOADS_DIR: str = "./uploads"

    @property
    def alert_email_list(self) -> List[str]:
        return [e.strip() for e in self.ALERT_EMAILS.split(",") if e.strip()]


settings = Settings()

if not settings.JWT_SECRET or settings.JWT_SECRET in _PUBLICLY_KNOWN_SECRETS or len(settings.JWT_SECRET) < 32:
    logger.warning(
        "[SECURITY] JWT_SECRET is missing, too short or publicly known. "
        "Using a random secret for this run; set JWT_SECRET (32+ random chars) in .env "
        "so logins survive restarts."
    )
    settings.JWT_SECRET = secrets.token_urlsafe(48)

if settings.AI_ENGINE_API_KEY in _PUBLICLY_KNOWN_SECRETS:
    logger.warning("[SECURITY] AI_ENGINE_API_KEY is a publicly known value and has been disabled. Set a new one in .env.")
    settings.AI_ENGINE_API_KEY = ""
