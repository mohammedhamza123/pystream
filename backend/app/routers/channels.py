from typing import Annotated, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.dependencies import get_current_user, get_current_user_optional
from app.models import Channel, Short, Subscription, User, Video
from app.schemas import ChannelPublic, ChannelUpdate

router = APIRouter(prefix="/channels", tags=["channels"])


def _public(
    db: Session,
    ch: Channel,
    viewer: Optional[User] = None,
) -> ChannelPublic:
    """تحويل صف القناة إلى نموذج عام مع حساب الإحصاءات وحالة الاشتراك.

    يحسب عدد المشتركين والفيديوهات والمقاطع، ويحدّد إن كان ``viewer`` مشتركاً.
    """
    # عدد المشتركين في القناة.
    sub_count = (
        db.query(func.count())
        .select_from(Subscription)
        .filter(Subscription.channel_id == ch.id)
        .scalar()
        or 0
    )
    # عدد فيديوهات القناة.
    vid_count = (
        db.query(func.count())
        .select_from(Video)
        .filter(Video.channel_id == ch.id)
        .scalar()
        or 0
    )
    # عدد المقاطع القصيرة للقناة.
    short_count = (
        db.query(func.count())
        .select_from(Short)
        .filter(Short.channel_id == ch.id)
        .scalar()
        or 0
    )
    # تحديد حالة اشتراك الزائر الحالي (يبقى None للزوّار غير المسجّلين).
    subscribed: Optional[bool] = None
    if viewer:
        subscribed = (
            db.query(Subscription)
            .filter(
                Subscription.subscriber_id == viewer.id,
                Subscription.channel_id == ch.id,
            )
            .first()
            is not None
        )
    # جلب مالك القناة من العلاقة المحمّلة، أو استعلامه يدوياً عند غيابها.
    owner = getattr(ch, "owner", None)
    if owner is None:
        owner = db.query(User).filter(User.id == ch.user_id).first()
    return ChannelPublic(
        id=ch.id,
        user_id=ch.user_id,
        name=ch.name,
        handle=ch.handle,
        description=ch.description or "",
        banner_url=ch.banner_url,
        owner_username=owner.username if owner else "",
        owner_avatar=owner.avatar_url if owner else None,
        subscriber_count=int(sub_count),
        video_count=int(vid_count),
        short_count=int(short_count),
        created_at=ch.created_at,
        subscribed=subscribed,
    )


@router.get("/by-handle/{handle}", response_model=ChannelPublic)
def by_handle(
    handle: str,
    db: Annotated[Session, Depends(get_db)],
    viewer: Annotated[Optional[User], Depends(get_current_user_optional)],
):
    """جلب قناة عبر معرّفها (handle) لعرض صفحتها العامة."""
    ch = db.query(Channel).options(joinedload(Channel.owner)).filter(Channel.handle == handle).first()
    if not ch:
        raise HTTPException(status_code=404, detail="Channel not found")
    return _public(db, ch, viewer)


@router.get("/me", response_model=ChannelPublic)
def my_channel(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
):
    """جلب قناة المستخدم الحالي (تتطلّب تسجيل الدخول)."""
    ch = db.query(Channel).filter(Channel.user_id == user.id).first()
    if not ch:
        raise HTTPException(status_code=404, detail="No channel")
    return _public(db, ch, user)


@router.patch("/me", response_model=ChannelPublic)
def update_my_channel(
    body: ChannelUpdate,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
):
    """تحديث اسم و/أو وصف قناة المستخدم الحالي (يُحدَّث المُرسَل فقط)."""
    ch = db.query(Channel).filter(Channel.user_id == user.id).first()
    if not ch:
        raise HTTPException(status_code=404, detail="No channel")
    # تحديث الحقول الاختيارية فقط إن وُجدت في الطلب.
    if body.name is not None:
        ch.name = body.name.strip()
    if body.description is not None:
        ch.description = body.description
    db.commit()
    db.refresh(ch)
    return _public(db, ch, user)


@router.post("/{channel_id}/subscribe")
def subscribe(
    channel_id: int,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
):
    """تبديل الاشتراك في قناة: يشترك إن لم يكن مشتركاً، ويلغي الاشتراك إن كان كذلك."""
    ch = db.query(Channel).filter(Channel.id == channel_id).first()
    if not ch:
        raise HTTPException(status_code=404, detail="Channel not found")
    # لا يمكن للمستخدم الاشتراك في قناته الخاصة.
    if ch.user_id == user.id:
        raise HTTPException(status_code=400, detail="Cannot subscribe to yourself")
    # البحث عن اشتراك قائم لتحديد ما إذا كنا سنضيف أو نحذف.
    row = (
        db.query(Subscription)
        .filter(
            Subscription.subscriber_id == user.id,
            Subscription.channel_id == channel_id,
        )
        .first()
    )
    # موجود مسبقاً → إلغاء الاشتراك.
    if row:
        db.delete(row)
        db.commit()
        return {"subscribed": False}
    # غير موجود → إنشاء اشتراك جديد.
    db.add(Subscription(subscriber_id=user.id, channel_id=channel_id))
    db.commit()
    return {"subscribed": True}
