from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.config import settings

# سياق تشفير كلمات المرور باستخدام خوارزمية bcrypt الآمنة.
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def verify_password(plain: str, hashed: str) -> bool:
    """التحقق من تطابق كلمة المرور النصية مع نسختها المشفّرة المخزّنة."""
    return pwd_context.verify(plain, hashed)


def hash_password(plain: str) -> str:
    """تشفير كلمة المرور النصية لتخزينها بأمان في قاعدة البيانات."""
    return pwd_context.hash(plain)


def create_access_token(sub: str) -> str:
    """إنشاء رمز دخول JWT موقّع للمستخدم.

    ``sub`` هو معرّف المستخدم (subject)، ويُضاف تاريخ انتهاء الصلاحية ``exp``
    اعتماداً على المدة المحدّدة في الإعدادات.
    """
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=settings.access_token_expire_minutes
    )
    return jwt.encode(
        {"sub": sub, "exp": expire},
        settings.secret_key,
        algorithm=settings.algorithm,
    )


def decode_token(token: str) -> str | None:
    """فك تشفير رمز JWT والتحقق من صحته وإرجاع معرّف المستخدم بداخله.

    تُرجع ``None`` إذا كان الرمز غير صالح أو منتهي الصلاحية أو لا يحتوي على
    حقل ``sub`` نصي.
    """
    try:
        payload = jwt.decode(
            token, settings.secret_key, algorithms=[settings.algorithm]
        )
        sub = payload.get("sub")
        if isinstance(sub, str):
            return sub
    except JWTError:
        # رمز تالف أو منتهي الصلاحية: نتجاهل الخطأ ونرجع None بالأسفل.
        pass
    return None
