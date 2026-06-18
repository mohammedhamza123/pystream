from typing import Annotated, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth import decode_token
from app.database import get_db
from app.models import User

# مخطّط مصادقة Bearer؛ auto_error=False يعني عدم رمي خطأ تلقائياً عند غياب
# الترويسة، حتى نتمكن من دعم الطلبات المجهولة (الزوّار) أيضاً.
security = HTTPBearer(auto_error=False)


def get_current_user_optional(
    db: Annotated[Session, Depends(get_db)],
    cred: Annotated[
        Optional[HTTPAuthorizationCredentials],
        Depends(security),
    ],
) -> Optional[User]:
    """إرجاع المستخدم الحالي من رمز المصادقة، أو ``None`` إن كان زائراً.

    تُستخدم في نقاط النهاية التي تعمل للجميع لكنها تخصّص النتائج إن كان
    المستخدم مسجّل الدخول (مثل إظهار حالة الإعجاب/الاشتراك).
    """
    # لا توجد ترويسة مصادقة → زائر غير مسجّل.
    if cred is None or not cred.credentials:
        return None
    # فك الرمز للحصول على معرّف المستخدم.
    user_id = decode_token(cred.credentials)
    if user_id is None:
        return None
    # المعرّف يجب أن يكون رقماً صحيحاً.
    try:
        uid = int(user_id)
    except ValueError:
        return None
    # جلب المستخدم من قاعدة البيانات (قد يكون None إذا حُذف الحساب).
    return db.query(User).filter(User.id == uid).first()


def get_current_user(
    user: Annotated[Optional[User], Depends(get_current_user_optional)],
) -> User:
    """فرض تسجيل الدخول: تُرجع المستخدم أو ترمي خطأ 401 إن لم يكن مصادقاً.

    تُستخدم في نقاط النهاية التي تتطلّب حساباً (الرفع، التعليق، الاشتراك...).
    """
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )
    return user
