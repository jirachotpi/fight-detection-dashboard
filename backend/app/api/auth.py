from fastapi import APIRouter, HTTPException, Depends, Query, status
from fastapi.security import OAuth2PasswordBearer
from app.core.database import get_db
from app.core.security import hash_password, verify_password, create_access_token, decode_token
from app.schemas.schemas import LoginRequest, TokenResponse, UserCreate, UserOut
from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field
from bson import ObjectId

router = APIRouter()
# auto_error=False: the token may also arrive as ?token=... (needed for <img>/<video>
# tags and navigator.sendBeacon, which cannot send an Authorization header).
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

INVALID_LOGIN_MESSAGE = "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"


def doc_to_user_out(doc: dict) -> UserOut:
    return UserOut(
        id=str(doc["_id"]),
        username=doc["username"],
        email=doc["email"],
        role=doc["role"],
        is_active=doc["is_active"],
        created_at=doc["created_at"]
    )


async def user_from_token(token: Optional[str]) -> Optional[dict]:
    """Return the active user for a JWT, or None if the token is missing or invalid."""
    if not token:
        return None
    payload = decode_token(token)
    if not payload or not payload.get("sub"):
        return None
    db = get_db()
    user = await db.users.find_one({"username": payload.get("sub")})
    if not user or not user.get("is_active"):
        return None
    return user


async def get_current_user(
    header_token: Optional[str] = Depends(oauth2_scheme),
    token: Optional[str] = Query(default=None, include_in_schema=False),
) -> dict:
    user = await user_from_token(header_token or token)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


async def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin required")
    return current_user


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest):
    db = get_db()
    clean_username = (data.username or "").strip()
    if not clean_username:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="กรุณาระบุชื่อผู้ใช้งานหรืออีเมล"
        )
    if not data.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="กรุณาระบุรหัสผ่าน"
        )

    user = await db.users.find_one({
        "$or": [
            {"username": clean_username},
            {"email": clean_username.lower()}
        ]
    })
    # Same message for unknown user and wrong password, so the login form
    # cannot be used to discover which usernames exist.
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_LOGIN_MESSAGE
        )
    if not user.get("is_active"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="บัญชีผู้ใช้นี้ถูกปิดใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ"
        )

    token = create_access_token({"sub": user["username"], "role": user["role"]})
    return TokenResponse(
        access_token=token,
        user=doc_to_user_out(user)
    )


@router.get("/me", response_model=UserOut)
async def get_me(current_user: dict = Depends(get_current_user)):
    return doc_to_user_out(current_user)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


@router.post("/change-password")
async def change_password(data: ChangePasswordRequest, current_user: dict = Depends(get_current_user)):
    """เปลี่ยนรหัสผ่านของบัญชีที่ล็อกอินอยู่"""
    if not verify_password(data.current_password, current_user["password_hash"]):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="รหัสผ่านปัจจุบันไม่ถูกต้อง")
    if data.new_password == data.current_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม")
    db = get_db()
    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$set": {"password_hash": hash_password(data.new_password)}}
    )
    return {"ok": True, "message": "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว"}


@router.post("/users", response_model=UserOut, dependencies=[Depends(require_admin)])
async def create_user(data: UserCreate):
    db = get_db()
    existing = await db.users.find_one({"$or": [{"username": data.username}, {"email": data.email}]})
    if existing:
        raise HTTPException(status_code=400, detail="Username or email already exists")

    doc = {
        "username": data.username,
        "email": data.email,
        "password_hash": hash_password(data.password),
        "role": data.role,
        "is_active": True,
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.users.insert_one(doc)
    doc["_id"] = result.inserted_id
    return doc_to_user_out(doc)


@router.get("/users", response_model=list[UserOut], dependencies=[Depends(require_admin)])
async def list_users():
    db = get_db()
    users = await db.users.find({}).to_list(100)
    return [doc_to_user_out(u) for u in users]
