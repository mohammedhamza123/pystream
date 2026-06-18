from typing import Annotated, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user_optional
from app.models import Channel, User
from app.routers.channels import _public
from app.schemas import ProfilePublic, UserProfilePublic

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("/{username}", response_model=ProfilePublic)
def get_profile_by_username(
    username: str,
    db: Annotated[Session, Depends(get_db)],
    viewer: Annotated[Optional[User], Depends(get_current_user_optional)],
):
    """جلب الملف الشخصي العام لمستخدم باسمه: بياناته وقناته.

    ``viewer`` هو الزائر الحالي (قد يكون None) ويُستخدم لتحديد حالة اشتراكه
    في القناة المعروضة.
    """
    user = db.query(User).filter(User.username == username).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    ch = db.query(Channel).filter(Channel.user_id == user.id).first()
    if not ch:
        raise HTTPException(status_code=404, detail="Channel not found")
    return ProfilePublic(
        user=UserProfilePublic(
            id=user.id,
            username=user.username,
            avatar_url=user.avatar_url,
            created_at=user.created_at,
        ),
        channel=_public(db, ch, viewer),
    )
