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
from app.models import Channel, Comment, User, Video, VideoLike
from app.schemas import CommentCreate, CommentPublic, VideoCreate, VideoPublic

router = APIRouter(prefix="/videos", tags=["videos"])

ALLOWED_EXT = {".mp4", ".webm", ".mov", ".mkv"}
ALLOWED_IMG = {".jpg", ".jpeg", ".png", ".webp"}


def _avatar_url(user: Optional[User]) -> Optional[str]:
    """إرجاع اسم ملف الصورة الرمزية للمستخدم إن وُجد، وإلا None."""
    if user and user.avatar_url:
        return user.avatar_url
    return None


def _build_comment_tree(
    rows: list[Comment],
    db: Session,
) -> list[CommentPublic]:
    """تحويل قائمة مسطّحة من التعليقات إلى شجرة (تعليقات رئيسية مع ردودها).

    يستخدم ذاكرة تخزين مؤقت لأسماء المستخدمين (ucache) لتقليل استعلامات
    قاعدة البيانات، ثم يربط كل رد بأبيه عبر parent_id ويرتّب النتائج.
    """
    ucache: dict[int, tuple[str, Optional[str]]] = {}  # كاش: user_id → (الاسم، الصورة).
    by_id: dict[int, CommentPublic] = {}  # خريطة: id التعليق → نموذجه العام.
    roots: list[CommentPublic] = []  # التعليقات الرئيسية (بلا أب).

    # المرحلة 1: بناء نموذج عام لكل تعليق وتخزينه في الخريطة.
    for c in rows:
        if c.user_id not in ucache:
            u = db.query(User).filter(User.id == c.user_id).first()
            ucache[c.user_id] = (
                u.username if u else "user",
                _avatar_url(u),
            )
        uname, av = ucache[c.user_id]
        pub = CommentPublic(
            id=c.id,
            video_id=c.video_id,
            user_id=c.user_id,
            username=uname,
            avatar_url=av,
            parent_id=c.parent_id,
            content=c.content,
            created_at=c.created_at,
            replies=[],
        )
        by_id[c.id] = pub

    # المرحلة 2: إلحاق كل رد بأبيه، أو اعتباره تعليقاً رئيسياً إن لم يكن له أب.
    for c in rows:
        pub = by_id[c.id]
        if c.parent_id and c.parent_id in by_id:
            by_id[c.parent_id].replies.append(pub)
        else:
            roots.append(pub)

    # ترتيب: التعليقات الرئيسية من الأحدث للأقدم، والردود من الأقدم للأحدث.
    roots.sort(key=lambda x: x.created_at, reverse=True)
    for pub in by_id.values():
        pub.replies.sort(key=lambda x: x.created_at)
    return roots


def _tags_list(tags_csv: str) -> list[str]:
    """تحويل الوسوم المخزّنة كنص مفصول بفواصل إلى قائمة نظيفة بلا فراغات."""
    if not tags_csv:
        return []
    return [t.strip() for t in tags_csv.split(",") if t.strip()]


def _to_public(
    v: Video,
    db: Session,
    current: Optional[User] = None,
) -> VideoPublic:
    """تحويل صف الفيديو إلى نموذج عام مع حساب الإعجابات وحالة إعجاب المستخدم الحالي."""
    ch = v.channel
    # عدد الإعجابات (is_like=True).
    likes = (
        db.query(func.count())
        .select_from(VideoLike)
        .filter(VideoLike.video_id == v.id, VideoLike.is_like.is_(True))
        .scalar()
        or 0
    )
    # عدد عدم الإعجاب (is_like=False).
    dislikes = (
        db.query(func.count())
        .select_from(VideoLike)
        .filter(VideoLike.video_id == v.id, VideoLike.is_like.is_(False))
        .scalar()
        or 0
    )
    # حالة إعجاب المستخدم الحالي بهذا الفيديو (True/False/None).
    user_like: Optional[bool] = None
    if current:
        row = (
            db.query(VideoLike)
            .filter(VideoLike.video_id == v.id, VideoLike.user_id == current.id)
            .first()
        )
        if row:
            user_like = row.is_like
    return VideoPublic(
        id=v.id,
        channel_id=v.channel_id,
        title=v.title,
        description=v.description,
        file_name=v.file_name,
        thumb_file=v.thumb_file,
        duration_hint_sec=v.duration_hint_sec,
        views=v.views,
        skill_level=v.skill_level,
        code_language=v.code_language,
        tags=_tags_list(v.tags_csv),
        created_at=v.created_at,
        channel_handle=ch.handle if ch else "",
        channel_name=ch.name if ch else "",
        likes_count=int(likes),
        dislikes_count=int(dislikes),
        user_like=user_like,
    )


@router.get("", response_model=list[VideoPublic])
def list_videos(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[Optional[User], Depends(get_current_user_optional)],
    q: Optional[str] = None,
    skill: Optional[str] = None,
    lang: Optional[str] = None,
    channel_handle: Optional[str] = None,
    limit: int = Query(24, ge=1, le=96),
    offset: int = Query(0, ge=0),
):
    """عرض قائمة الفيديوهات مع دعم البحث والتصفية والترقيم (pagination).

    تتيح التصفية حسب القناة، أو كلمة بحث في العنوان/الوصف، أو مستوى المهارة،
    أو لغة البرمجة، مرتّبة من الأحدث.
    """
    stmt = db.query(Video).options(joinedload(Video.channel))
    # تصفية حسب قناة محدّدة عند تمرير channel_handle.
    if channel_handle:
        stmt = stmt.join(Channel).filter(Channel.handle == channel_handle)
    # بحث نصّي في العنوان أو الوصف.
    if q:
        like = f"%{q}%"
        stmt = stmt.filter(
            (Video.title.ilike(like)) | (Video.description.ilike(like))
        )
    # تصفية حسب مستوى المهارة (مع تجاهل "all").
    if skill and skill != "all":
        stmt = stmt.filter(Video.skill_level == skill)
    # تصفية حسب لغة البرمجة.
    if lang:
        stmt = stmt.filter(Video.code_language.ilike(lang))
    # الترتيب من الأحدث، ثم تطبيق الإزاحة والحد للترقيم.
    stmt = stmt.order_by(Video.created_at.desc())
    rows = stmt.offset(offset).limit(limit).all()
    return [_to_public(v, db, user) for v in rows]


@router.get("/{video_id}", response_model=VideoPublic)
def get_video(
    video_id: int,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[Optional[User], Depends(get_current_user_optional)],
):
    """جلب تفاصيل فيديو واحد بمعرّفه، أو خطأ 404 إن لم يوجد."""
    v = (
        db.query(Video)
        .options(joinedload(Video.channel))
        .filter(Video.id == video_id)
        .first()
    )
    if not v:
        raise HTTPException(status_code=404, detail="Video not found")
    return _to_public(v, db, user)


@router.post("/{video_id}/view")
def add_view(video_id: int, db: Annotated[Session, Depends(get_db)]):
    """زيادة عدّاد مشاهدات الفيديو بمقدار واحد (لا تتطلّب تسجيل دخول)."""
    v = db.query(Video).filter(Video.id == video_id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Video not found")
    v.views = (v.views or 0) + 1
    db.commit()
    return {"ok": True, "views": v.views}


@router.post("", response_model=VideoPublic, status_code=status.HTTP_201_CREATED)
async def upload_video(
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
    title: str = Form(...),
    description: str = Form(""),
    skill_level: str = Form("any"),
    code_language: Optional[str] = Form(None),
    tags: str = Form(""),
    duration_hint_sec: int = Form(0),
    video: UploadFile = File(...),
    thumbnail: Optional[UploadFile] = File(None),
):
    """رفع فيديو جديد لقناة المستخدم مع بياناته الوصفية وصورته المصغّرة الاختيارية.

    يتحقق من امتداد الملف، يحفظ الفيديو (والصورة إن وُجدت) بأسماء عشوائية
    فريدة، ثم ينشئ سجلّ الفيديو في قاعدة البيانات.
    """
    ch = db.query(Channel).filter(Channel.user_id == user.id).first()
    if not ch:
        raise HTTPException(status_code=400, detail="Channel missing")
    # التحقق من صحة البيانات الوصفية عبر نموذج Pydantic.
    meta = VideoCreate(
        title=title,
        description=description,
        skill_level=skill_level,
        code_language=code_language or None,
        tags=tags,
        duration_hint_sec=duration_hint_sec,
    )
    # رفض الامتدادات غير المسموح بها، ثم حفظ الفيديو باسم عشوائي فريد.
    suffix = os.path.splitext(video.filename or "")[1].lower()
    if suffix not in ALLOWED_EXT:
        raise HTTPException(status_code=400, detail="Unsupported video format")
    vid_name = f"{uuid.uuid4().hex}{suffix}"
    path = settings.videos_dir / vid_name
    content = await video.read()
    path.write_bytes(content)
    # حفظ الصورة المصغّرة إن رُفعت وكان امتدادها مسموحاً.
    thumb_name: Optional[str] = None
    if thumbnail and thumbnail.filename:
        ts = os.path.splitext(thumbnail.filename)[1].lower()
        if ts in ALLOWED_IMG:
            thumb_name = f"{uuid.uuid4().hex}{ts}"
            (settings.thumbs_dir / thumb_name).write_bytes(await thumbnail.read())
    # إنشاء سجلّ الفيديو في قاعدة البيانات.
    row = Video(
        channel_id=ch.id,
        title=meta.title.strip(),
        description=meta.description,
        file_name=vid_name,
        thumb_file=thumb_name,
        duration_hint_sec=meta.duration_hint_sec,
        skill_level=meta.skill_level,
        code_language=meta.code_language,
        tags_csv=meta.tags,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    # إعادة تحميل الفيديو مع علاقته بالقناة لإرجاع تمثيل عام كامل.
    v2 = (
        db.query(Video)
        .options(joinedload(Video.channel))
        .filter(Video.id == row.id)
        .first()
    )
    return _to_public(v2 or row, db, user)


@router.post("/{video_id}/like")
def like_video(
    video_id: int,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
    is_like: bool = Query(True),
):
    """تسجيل إعجاب/عدم إعجاب بفيديو مع منطق التبديل (toggle).

    إذا كرّر المستخدم نفس التقييم يُلغى، وإذا عكسه يُحدَّث، وإلا يُنشأ تقييم جديد.
    """
    v = db.query(Video).filter(Video.id == video_id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Video not found")
    # البحث عن تقييم سابق لنفس المستخدم على هذا الفيديو.
    existing = (
        db.query(VideoLike)
        .filter(VideoLike.video_id == video_id, VideoLike.user_id == user.id)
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
        db.add(
            VideoLike(user_id=user.id, video_id=video_id, is_like=is_like)
        )
    db.commit()
    # إرجاع حالة الفيديو المحدّثة (مع العدّادات الجديدة).
    return get_video(video_id, db, user)


@router.get("/{video_id}/comments", response_model=list[CommentPublic])
def list_comments(video_id: int, db: Annotated[Session, Depends(get_db)]):
    """جلب كل تعليقات الفيديو مرتّبة على شكل شجرة (تعليقات رئيسية وردودها)."""
    if not db.query(Video).filter(Video.id == video_id).first():
        raise HTTPException(status_code=404, detail="Video not found")
    rows = (
        db.query(Comment)
        .filter(Comment.video_id == video_id)
        .order_by(Comment.created_at.asc())
        .all()
    )
    return _build_comment_tree(rows, db)


@router.post(
    "/{video_id}/comments",
    response_model=CommentPublic,
    status_code=status.HTTP_201_CREATED,
)
def post_comment(
    video_id: int,
    body: CommentCreate,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
):
    """إضافة تعليق (أو رد) على فيديو من قِبل المستخدم الحالي."""
    v = db.query(Video).filter(Video.id == video_id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Video not found")
    # في حالة الرد: التأكد أن التعليق الأب موجود ويعود لنفس الفيديو.
    if body.parent_id is not None:
        parent = (
            db.query(Comment)
            .filter(Comment.id == body.parent_id, Comment.video_id == video_id)
            .first()
        )
        if not parent:
            raise HTTPException(status_code=400, detail="Parent comment not found")
    c = Comment(
        video_id=video_id,
        user_id=user.id,
        content=body.content.strip(),
        parent_id=body.parent_id,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return CommentPublic(
        id=c.id,
        video_id=c.video_id,
        user_id=c.user_id,
        username=user.username,
        avatar_url=_avatar_url(user),
        parent_id=c.parent_id,
        content=c.content,
        created_at=c.created_at,
        replies=[],
    )
