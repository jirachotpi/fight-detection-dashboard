from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime
from bson import ObjectId


class PyObjectId(str):
    @classmethod
    def __get_validators__(cls):
        yield cls.validate

    @classmethod
    def validate(cls, v):
        if not ObjectId.is_valid(str(v)):
            raise ValueError("Invalid ObjectId")
        return str(v)


# ─── User ───────────────────────────────────────────
class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: str
    password: str = Field(..., min_length=6)
    role: str = Field(default="viewer", pattern="^(admin|viewer)$")


class UserOut(BaseModel):
    id: str
    username: str
    email: str
    role: str
    is_active: bool
    created_at: datetime


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ─── Camera ─────────────────────────────────────────
class CameraCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    source_type: str = Field(..., pattern="^(rtsp|http|webcam|file)$")
    source_url: str = Field(..., description="RTSP URL, HTTP URL, webcam index (0,1,...) or file path")
    location: str = Field(default="", max_length=200)
    threshold: float = Field(default=0.50, ge=0.1, le=0.99)
    is_active: bool = True


class CameraUpdate(BaseModel):
    name: Optional[str] = None
    source_url: Optional[str] = None
    location: Optional[str] = None
    threshold: Optional[float] = None
    is_active: Optional[bool] = None


class CameraOut(BaseModel):
    id: str
    name: str
    source_type: str
    source_url: str
    location: str
    status: str  # online | offline | error | stopped
    threshold: float
    is_active: bool
    last_seen: Optional[datetime]
    created_at: datetime


# ─── Incident ────────────────────────────────────────
class IncidentOut(BaseModel):
    id: str
    camera_id: str
    camera_name: str
    location: str
    confidence: float
    track_ids: list[int]
    thumbnail_path: Optional[str]
    clip_path: Optional[str]
    model_used: str
    alert_sent: bool
    reviewed: bool
    reviewed_by: Optional[str]
    review_note: Optional[str]
    timestamp: datetime
    duration_seconds: Optional[float]
    source_type: Optional[str] = "camera"


class IncidentReview(BaseModel):
    reviewed: bool
    review_note: Optional[str] = None


# ─── AI Model ────────────────────────────────────────
class AIModelCreate(BaseModel):
    display_name: str
    architecture: str = Field(default="BiGRU", pattern="^(BiGRU|BiLSTM|Transformer)$")
    accuracy: Optional[float] = None
    f1_fight: Optional[float] = None
    auc_roc: Optional[float] = None
    recall_fight: Optional[float] = None
    sequence_length: int = 64
    num_features: int = 9


class AIModelOut(BaseModel):
    id: str
    filename: str
    display_name: str
    architecture: str
    metrics: dict
    is_active: bool
    sequence_length: int
    num_features: int
    file_size_mb: float
    uploaded_at: datetime
    uploaded_by: str


# ─── Notification ────────────────────────────────────
class NotificationOut(BaseModel):
    id: str
    incident_id: str
    camera_name: str
    location: str
    confidence: float
    timestamp: datetime
    is_read: bool


# ─── Event (from AI Engine) ──────────────────────────
class FightEventIn(BaseModel):
    camera_id: str
    events: list[dict]  # [{track_ids, confidence, model_used}]
    timestamp: str
