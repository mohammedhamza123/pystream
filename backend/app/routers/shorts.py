import os
import uuid
from typing import Annotated, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.database import get_db
from app.dependencies import get_current_user, get_current_user_optional
from app.models import Channel, Short, ShortComment, ShortLike, User
from app.schemas import (
    CommentCreate,
    ShortCommentPublic,
    ShortCreate,
    ShortPublic,
)

router = APIRouter(prefix="/shorts", tags=["shorts"])

ALLOWED_EXT = {".mp4", ".webm", ".mov", ".mkv"}
ALLOWED_IMG = {".jpg", ".jpeg", ".png", ".webp"}


def _avatar_url(user: Optional[User]) -> Optional[str]:
    """إرجاع اسم ملف الصورة الرمزية للمستخدم إن وُجد، وإلا None."""
    if user and user.avatar_url:
        return user.avatar_url
    return None


def _build_short_comment_tree(
    rows: list[ShortComment],
    db: Session,
) -> list[ShortCommentPublic]:
    """تحويل تعليقات المقطع القصير إلى شجرة (رئيسية مع ردودها)، مثل تعليقات الفيديو."""
    ucache: dict[int, tuple[str, Optional[str]]] = {}  # كاش: user_id → (الاسم، الصورة).
    by_id: dict[int, ShortCommentPublic] = {}  # خريطة: id التعليق → نموذجه العام.
    roots: list[ShortCommentPublic] = []  # التعليقات الرئيسية (بلا أب).

    # المرحلة 1: بناء نموذج عام لكل تعليق.
    for c in rows:
        if c.user_id not in ucache:
            u = db.query(User).filter(User.id == c.user_id).first()
            ucache[c.user_id] = (
                u.username if u else "user",
                _avatar_url(u),
            )
        uname, av = ucache[c.user_id]
        pub = ShortCommentPublic(
            id=c.id,
            short_id=c.short_id,
            user_id=c.user_id,
            username=uname,
            avatar_url=av,
            parent_id=c.parent_id,
            content=c.content,
            created_at=c.created_at,
            replies=[],
        )
        by_id[c.id] = pub

    # المرحلة 2: ربط كل رد بأبيه أو اعتباره تعليقاً رئيسياً.
    for c in rows:
        pub = by_id[c.id]
        if c.parent_id and c.parent_id in by_id:
            by_id[c.parent_id].replies.append(pub)
        else:
            roots.append(pub)

    # ترتيب: الرئيسية من الأحدث للأقدم، والردود من الأقدم للأحدث.
    roots.sort(key=lambda x: x.created_at, reverse=True)
    for pub in by_id.values():
        pub.replies.sort(key=lambda x: x.created_at)
    return roots


def _to_public(
    s: Short,
    db: Session,
    current: Optional[User] = None,
) -> ShortPublic:
    """تحويل صف المقطع القصير إلى نموذج عام مع الإعجابات وحالة إعجاب المستخدم الحالي."""
    ch = s.channel
    # عدد الإعجابات.
    likes = (
        db.query(func.count())
        .select_from(ShortLike)
        .filter(ShortLike.short_id == s.id, ShortLike.is_like.is_(True))
        .scalar()
        or 0
    )
    # عدد عدم الإعجاب.
    dislikes = (
        db.query(func.count())
        .select_from(ShortLike)
        .filter(ShortLike.short_id == s.id, ShortLike.is_like.is_(False))
        .scalar()
        or 0
    )
    # حالة إعجاب المستخدم الحالي بهذا المقطع.
    user_like: Optional[bool] = None
    if current:
        row = (
            db.query(ShortLike)
            .filter(ShortLike.short_id == s.id, ShortLike.user_id == current.id)
            .first()
        )
        if row:
            user_like = row.is_like
    # اسم مالك القناة (إن أمكن الوصول إليه).
    owner_u = ""
    if ch:
        ow = getattr(ch, "owner", None)
        if ow is not None:
            owner_u = ow.username
    return ShortPublic(
        id=s.id,
        channel_id=s.channel_id,
        caption=s.caption or "",
        file_name=s.file_name,
        thumb_file=s.thumb_file,
        views=s.views or 0,
        created_at=s.created_at,
        channel_handle=ch.handle if ch else "",
        channel_name=ch.name if ch else "",
        channel_owner_username=owner_u,
        likes_count=int(likes),
        dislikes_count=int(dislikes),
        user_like=user_like,
    )


@router.get("", response_model=list[ShortPublic])
def list_shorts(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[Optional[User], Depends(get_current_user_optional)],
    q: Optional[str] = None,
    channel_handle: Optional[str] = None,
    limit: int = Query(24, ge=1, le=96),
    offset: int = Query(0, ge=0),
):
    """عرض قائمة المقاطع القصيرة مع دعم البحث في النص والتصفية حسب القناة والترقيم."""
    stmt = (
        db.query(Short)
        .options(joinedload(Short.channel).joinedload(Channel.owner))
    )
    # تصفية حسب قناة محدّدة.
    if channel_handle:
        stmt = stmt.join(Channel).filter(Channel.handle == channel_handle)
    # بحث نصّي في النص التوضيحي (caption).
    if q:
        like = f"%{q}%"
        stmt = stmt.filter(Short.caption.ilike(like))
    # الترتيب من الأحدث ثم تطبيق الترقيم.
    stmt = stmt.order_by(Short.created_at.desc())
    rows = stmt.offset(offset).limit(limit).all()
    return [_to_public(x, db, user) for x in rows]


@router.get("/{short_id}", response_model=ShortPublic)
def get_short(
    short_id: int,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[Optional[User], Depends(get_current_user_optional)],
):
    """جلب تفاصيل مقطع قصير واحد بمعرّفه، أو خطأ 404 إن لم يوجد."""
    s = (
        db.query(Short)
        .options(joinedload(Short.channel).joinedload(Channel.owner))
        .filter(Short.id == short_id)
        .first()
    )
    if not s:
        raise HTTPException(status_code=404, detail="Short not found")
    return _to_public(s, db, user)


@router.post("/{short_id}/view")
def add_view(short_id: int, db: Annotated[Session, Depends(get_db)]):
    """زيادة عدّاد مشاهدات المقطع القصير بمقدار واحد."""
    s = db.query(Short).filter(Short.id == short_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Short not found")
    s.views = (s.views or 0) + 1
    db.commit()
    return {"ok": True, "views": s.views}


@router.post("", response_model=ShortPublic, status_code=status.HTTP_201_CREATED)
async def upload_short(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
    caption: str = Form(""),
    video: UploadFile = File(...),
    thumbnail: Optional[UploadFile] = File(None),
):
    """رفع مقطع قصير جديد لقناة المستخدم مع التحقق من الامتداد وحفظ الملفات."""
    ch = db.query(Channel).filter(Channel.user_id == user.id).first()
    if not ch:
        raise HTTPException(status_code=400, detail="Channel missing")
    meta = ShortCreate(caption=caption)
    # رفض الامتدادات غير المسموح بها ثم حفظ المقطع باسم عشوائي فريد.
    suffix = os.path.splitext(video.filename or "")[1].lower()
    if suffix not in ALLOWED_EXT:
        raise HTTPException(status_code=400, detail="Unsupported video format")
    fname = f"{uuid.uuid4().hex}{suffix}"
    path = settings.shorts_dir / fname
    path.write_bytes(await video.read())
    # حفظ الصورة المصغّرة إن رُفعت وكان امتدادها مسموحاً.
    thumb_name: Optional[str] = None
    if thumbnail and thumbnail.filename:
        ts = os.path.splitext(thumbnail.filename)[1].lower()
        if ts in ALLOWED_IMG:
            thumb_name = f"{uuid.uuid4().hex}{ts}"
            (settings.thumbs_dir / thumb_name).write_bytes(await thumbnail.read())
    # إنشاء سجلّ المقطع في قاعدة البيانات.
    row = Short(
        channel_id=ch.id,
        caption=meta.caption.strip(),
        file_name=fname,
        thumb_file=thumb_name,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    # إعادة تحميل المقطع مع القناة والمالك لإرجاع تمثيل عام كامل.
    s2 = (
        db.query(Short)
        .options(joinedload(Short.channel).joinedload(Channel.owner))
        .filter(Short.id == row.id)
        .first()
    )
    return _to_public(s2 or row, db, user)


@router.post("/{short_id}/like")
def like_short(
    short_id: int,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
    is_like: bool = Query(True),
):
    """تسجيل إعجاب/عدم إعجاب بمقطع قصير بنفس منطق التبديل المستخدم في الفيديو."""
    s = db.query(Short).filter(Short.id == short_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Short not found")
    # البحث عن تقييم سابق لنفس المستخدم على هذا المقطع.
    existing = (
        db.query(ShortLike)
        .filter(ShortLike.short_id == short_id, ShortLike.user_id == user.id)
        .first()
    )
    if existing:
        if existing.is_like == is_like:
            # نفس التقييم مكرّر → إلغاؤه.
            db.delete(existing)
        else:
            # تقييم معاكس → تحديثه.
            existing.is_like = is_like
    else:
        # لا يوجد تقييم سابق → إنشاء واحد جديد.
        db.add(ShortLike(user_id=user.id, short_id=short_id, is_like=is_like))
    db.commit()
    return get_short(short_id, db, user)


@router.get("/{short_id}/comments", response_model=list[ShortCommentPublic])
def list_comments(short_id: int, db: Annotated[Session, Depends(get_db)]):
    """جلب كل تعليقات المقطع القصير مرتّبة على شكل شجرة."""
    if not db.query(Short).filter(Short.id == short_id).first():
        raise HTTPException(status_code=404, detail="Short not found")
    rows = (
        db.query(ShortComment)
        .filter(ShortComment.short_id == short_id)
        .order_by(ShortComment.created_at.asc())
        .all()
    )
    return _build_short_comment_tree(rows, db)


@router.post(
    "/{short_id}/comments",
    response_model=ShortCommentPublic,
    status_code=status.HTTP_201_CREATED,
)
def post_comment(
    short_id: int,
    body: CommentCreate,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
):
    """إضافة تعليق (أو رد) على مقطع قصير من قِبل المستخدم الحالي."""
    s = db.query(Short).filter(Short.id == short_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Short not found")
    # في حالة الرد: التأكد أن التعليق الأب موجود ويعود لنفس المقطع.
    if body.parent_id is not None:
        parent = (
            db.query(ShortComment)
            .filter(ShortComment.id == body.parent_id, ShortComment.short_id == short_id)
            .first()
        )
        if not parent:
            raise HTTPException(status_code=400, detail="Parent comment not found")
    c = ShortComment(
        short_id=short_id,
        user_id=user.id,
        content=body.content.strip(),
        parent_id=body.parent_id,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return ShortCommentPublic(
        id=c.id,
        short_id=c.short_id,
        user_id=c.user_id,
        username=user.username,
        avatar_url=_avatar_url(user),
        parent_id=c.parent_id,
        content=c.content,
        created_at=c.created_at,
        replies=[],
    )
