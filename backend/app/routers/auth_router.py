import os
import uuid
from typing import Annotated, Optional

from email_validator import EmailNotValidError, validate_email
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.auth import create_access_token, hash_password, verify_password
from app.config import settings
from app.database import get_db
from app.dependencies import get_current_user
from app.models import Channel, User
from app.schemas import Token, UserLogin, UserPublic

router = APIRouter(prefix="/auth", tags=["auth"])

ALLOWED_IMG = {".jpg", ".jpeg", ".png", ".webp"}


def _validate_email(email: str) -> str:
    """التحقق من صحة صيغة البريد وإرجاعه بصيغة موحّدة (normalized).

    لا نفحص قابلية التسليم الفعلية، فقط الصيغة. يرمي خطأ 400 إن كان غير صالح.
    """
    try:
        return validate_email(email, check_deliverability=False).normalized
    except EmailNotValidError:
        raise HTTPException(status_code=400, detail="Invalid email")


@router.post("/register", response_model=Token)
async def register(
    db: Annotated[Session, Depends(get_db)],
    email: str = Form(...),
    username: str = Form(...),
    password: str = Form(...),
    avatar: Optional[UploadFile] = File(None),
):
    """تسجيل مستخدم جديد وإنشاء قناة افتراضية له، ثم إرجاع رمز دخول.

    يتحقق من البريد واسم المستخدم وكلمة المرور، يرفض المكرّر، يحفظ الصورة
    الرمزية إن وُجدت، ثم يولّد معرّف قناة (handle) فريداً.
    """
    # التحقق من المدخلات الأساسية (صيغة البريد وطول الاسم وكلمة المرور).
    email_norm = _validate_email(email)
    username = username.strip()
    if len(username) < 2 or len(username) > 64:
        raise HTTPException(status_code=400, detail="Username must be 2-64 chars")
    if len(password) < 6 or len(password) > 128:
        raise HTTPException(status_code=400, detail="Password must be 6-128 chars")

    # رفض البريد أو اسم المستخدم المستخدم مسبقاً.
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    if db.query(User).filter(User.username == username).first():
        raise HTTPException(status_code=400, detail="Username taken")

    # حفظ الصورة الرمزية إن رُفعت، باسم عشوائي فريد وبامتداد مسموح به فقط.
    avatar_name: Optional[str] = None
    if avatar and avatar.filename:
        ext = os.path.splitext(avatar.filename)[1].lower()
        if ext not in ALLOWED_IMG:
            raise HTTPException(status_code=400, detail="Unsupported avatar format")
        avatar_name = f"{uuid.uuid4().hex}{ext}"
        (settings.avatars_dir / avatar_name).write_bytes(await avatar.read())

    # إنشاء المستخدم مع تشفير كلمة المرور قبل الحفظ.
    user = User(
        email=email_norm,
        username=username,
        hashed_password=hash_password(password),
        avatar_url=avatar_name,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    # توليد معرّف قناة (handle) من اسم المستخدم، وإضافة رقم متسلسل لضمان تفرّده.
    handle = username.lower().replace(" ", "_")[:60]
    base = handle
    n = 0
    while db.query(Channel).filter(Channel.handle == handle).first():
        n += 1
        handle = f"{base}_{n}"
    # إنشاء قناة افتراضية مرتبطة بالمستخدم.
    ch = Channel(
        user_id=user.id,
        name=f"{user.username}",
        handle=handle,
        description="",
    )
    db.add(ch)
    db.commit()
    # إصدار رمز دخول للمستخدم الجديد مباشرة بعد التسجيل.
    token = create_access_token(str(user.id))
    return Token(access_token=token)


@router.post("/login", response_model=Token)
def login(body: UserLogin, db: Annotated[Session, Depends(get_db)]):
    """تسجيل الدخول: التحقق من البريد وكلمة المرور وإرجاع رمز دخول جديد."""
    user = db.query(User).filter(User.email == body.email.lower()).first()
    # رسالة خطأ موحّدة سواء كان البريد غير موجود أو كلمة المرور خاطئة (لأمان أعلى).
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )
    return Token(access_token=create_access_token(str(user.id)))


@router.get("/me", response_model=UserPublic)
def me(user: Annotated[User, Depends(get_current_user)]):
    """إرجاع بيانات المستخدم الحالي بناءً على رمز المصادقة."""
    return user
