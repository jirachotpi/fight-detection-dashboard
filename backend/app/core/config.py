from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List
import secrets


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore"
    )

    # MongoDB
    MONGODB_URL: str = "mongodb://localhost:27017"
    MONGODB_DB: str = "fight_detection"

    # Redis
    REDIS_URL: str = "redis://localhost:6379"

    # JWT
    JWT_SECRET: str = secrets.token_urlsafe(32)
    JWT_EXPIRE_HOURS: int = 24

    # Email / SMTP
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 465
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    ALERT_EMAILS: str = ""  # comma-separated

    # Dashboard
    DASHBOARD_URL: str = "http://localhost:3000"

    # AI Engine API Key
    AI_ENGINE_API_KEY: str = secrets.token_urlsafe(32)

    # Storage
    CLIPS_DIR: str = "./clips"
    THUMBNAILS_DIR: str = "./thumbnails"
    UPLOADS_DIR: str = "./uploads"

    @property
    def alert_email_list(self) -> List[str]:
        return [e.strip() for e in self.ALERT_EMAILS.split(",") if e.strip()]


settings = Settings()
