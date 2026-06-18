from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.dependencies import get_current_user
from app.models import (
    Channel,
    Comment,
    LiveStream,
    Short,
    ShortComment,
    ShortLike,
    Subscription,
    User,
    Video,
    VideoLike,
)
from app.schemas import (
    CreatorDashboard,
    DashboardCommentStat,
    DashboardShortStat,
    DashboardVideoStat,
)

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/me", response_model=CreatorDashboard)
def my_dashboard(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
):
    """بناء لوحة تحكم صانع المحتوى لقناة المستخدم الحالي.

    تجمع الإحصاءات الكلية (مشاهدات، إعجابات، مشتركون، بثوث) وقوائم أفضل
    وأحدث الفيديوهات والمقاطع وأحدث التعليقات.
    """
    ch = db.query(Channel).filter(Channel.user_id == user.id).first()
    if not ch:
        raise HTTPException(status_code=404, detail="No channel")

    # جلب كل فيديوهات ومقاطع القناة مرتّبة من الأحدث.
    videos = (
        db.query(Video)
        .filter(Video.channel_id == ch.id)
        .order_by(Video.created_at.desc())
        .all()
    )
    shorts = (
        db.query(Short)
        .filter(Short.channel_id == ch.id)
        .order_by(Short.created_at.desc())
        .all()
    )

    # دالة مساعدة: حساب عدد إعجابات فيديو معيّن.
    def video_likes(vid: int) -> int:
        return int(
            db.query(func.count())
            .select_from(VideoLike)
            .filter(VideoLike.video_id == vid, VideoLike.is_like.is_(True))
            .scalar()
            or 0
        )

    # دالة مساعدة: حساب عدد إعجابات مقطع قصير معيّن.
    def short_likes(sid: int) -> int:
        return int(
            db.query(func.count())
            .select_from(ShortLike)
            .filter(ShortLike.short_id == sid, ShortLike.is_like.is_(True))
            .scalar()
            or 0
        )

    # تجهيز إحصاءات كل فيديو ومقطع لعرضها في اللوحة.
    video_stats = [
        DashboardVideoStat(
            id=v.id,
            title=v.title,
            views=v.views or 0,
            likes_count=video_likes(v.id),
            created_at=v.created_at,
        )
        for v in videos
    ]
    short_stats = [
        DashboardShortStat(
            id=s.id,
            caption=(s.caption or "")[:80] or f"مقطع #{s.id}",
            views=s.views or 0,
            likes_count=short_likes(s.id),
            created_at=s.created_at,
        )
        for s in shorts
    ]

    # الإجماليات الكلية للمشاهدات والإعجابات عبر الفيديوهات والمقاطع.
    total_views = sum(v.views or 0 for v in videos) + sum(s.views or 0 for s in shorts)
    total_likes = sum(video_likes(v.id) for v in videos) + sum(
        short_likes(s.id) for s in shorts
    )

    # عدد المشتركين في القناة.
    sub_count = int(
        db.query(func.count())
        .select_from(Subscription)
        .filter(Subscription.channel_id == ch.id)
        .scalar()
        or 0
    )

    # إجمالي عدد البثوث المباشرة (الحالية والمنتهية) للقناة.
    live_total = int(
        db.query(func.count())
        .select_from(LiveStream)
        .filter(LiveStream.channel_id == ch.id)
        .scalar()
        or 0
    )

    # أفضل 5 فيديوهات/مقاطع حسب المشاهدات، وأحدث 5 فيديوهات.
    top_videos = sorted(video_stats, key=lambda x: x.views, reverse=True)[:5]
    recent_videos = video_stats[:5]
    top_shorts = sorted(short_stats, key=lambda x: x.views, reverse=True)[:5]

    # جمع أحدث التعليقات على فيديوهات ومقاطع القناة.
    video_ids = [v.id for v in videos]
    short_ids = [s.id for s in shorts]
    recent_comments: list[DashboardCommentStat] = []

    # تعليقات الفيديوهات (إن وُجدت فيديوهات).
    if video_ids:
        vcomments = (
            db.query(Comment)
            .options(joinedload(Comment.user))
            .filter(Comment.video_id.in_(video_ids))
            .order_by(Comment.created_at.desc())
            .limit(15)
            .all()
        )
        vmap = {v.id: v.title for v in videos}
        for c in vcomments:
            recent_comments.append(
                DashboardCommentStat(
                    id=c.id,
                    content=c.content[:120],
                    username=c.user.username if c.user else "user",
                    target_type="video",
                    target_title=vmap.get(c.video_id, ""),
                    created_at=c.created_at,
                )
            )

    # تعليقات المقاطع القصيرة (إن وُجدت مقاطع).
    if short_ids:
        scomments = (
            db.query(ShortComment)
            .options(joinedload(ShortComment.user))
            .filter(ShortComment.short_id.in_(short_ids))
            .order_by(ShortComment.created_at.desc())
            .limit(15)
            .all()
        )
        smap = {s.id: (s.caption or f"مقطع #{s.id}")[:80] for s in shorts}
        for c in scomments:
            recent_comments.append(
                DashboardCommentStat(
                    id=c.id,
                    content=c.content[:120],
                    username=c.user.username if c.user else "user",
                    target_type="short",
                    target_title=smap.get(c.short_id, ""),
                    created_at=c.created_at,
                )
            )

    # دمج تعليقات النوعين وترتيبها من الأحدث وأخذ أحدث 10 فقط.
    recent_comments.sort(key=lambda x: x.created_at, reverse=True)
    recent_comments = recent_comments[:10]

    return CreatorDashboard(
        channel_name=ch.name,
        channel_handle=ch.handle,
        subscriber_count=sub_count,
        video_count=len(videos),
        short_count=len(shorts),
        total_views=total_views,
        total_likes=total_likes,
        live_streams_total=live_total,
        top_videos=top_videos,
        recent_videos=recent_videos,
        top_shorts=top_shorts,
        recent_comments=recent_comments,
    )
