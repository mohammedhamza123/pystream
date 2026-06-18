from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database import Base


class User(Base):
    """جدول المستخدمين: يخزّن بيانات الحساب وكلمة المرور المشفّرة والصورة الرمزية."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    username = Column(String(64), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    avatar_url = Column(String(512), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # علاقات: قناة واحدة لكل مستخدم، وتعليقاته على الفيديوهات والمقاطع.
    channel = relationship("Channel", back_populates="owner", uselist=False)
    comments = relationship("Comment", back_populates="user")
    short_comments = relationship("ShortComment", back_populates="user")


class Channel(Base):
    """جدول القنوات: قناة واحدة لكل مستخدم تحمل اسماً ومعرّفاً (handle) ووصفاً."""

    __tablename__ = "channels"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    name = Column(String(128), nullable=False)
    handle = Column(String(64), unique=True, index=True, nullable=False)
    description = Column(Text, default="")
    banner_url = Column(String(512), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # علاقات: مالك القناة، وفيديوهاتها، ومقاطعها القصيرة، واشتراكاتها.
    owner = relationship("User", back_populates="channel")
    videos = relationship("Video", back_populates="channel")
    shorts = relationship("Short", back_populates="channel")
    subscriptions = relationship("Subscription", back_populates="channel")


class Subscription(Base):
    """جدول الاشتراكات: يربط مشتركاً بقناة. القيد الفريد يمنع تكرار الاشتراك."""

    __tablename__ = "subscriptions"
    __table_args__ = (UniqueConstraint("subscriber_id", "channel_id", name="uq_sub"),)

    id = Column(Integer, primary_key=True, index=True)
    subscriber_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    channel_id = Column(Integer, ForeignKey("channels.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    channel = relationship("Channel", back_populates="subscriptions")


class Video(Base):
    """جدول الفيديوهات: بيانات الفيديو واسم ملفه وصورته المصغّرة وعدد مشاهداته."""

    __tablename__ = "videos"

    id = Column(Integer, primary_key=True, index=True)
    channel_id = Column(Integer, ForeignKey("channels.id"), nullable=False)
    title = Column(String(512), nullable=False)
    description = Column(Text, default="")
    file_name = Column(String(512), nullable=False)
    thumb_file = Column(String(512), nullable=True)
    duration_hint_sec = Column(Integer, default=0)
    views = Column(Integer, default=0)
    skill_level = Column(String(32), default="any")
    code_language = Column(String(64), nullable=True)
    tags_csv = Column(String(512), default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    # علاقات: القناة المالكة، والتعليقات والإعجابات (تُحذف تلقائياً مع الفيديو).
    channel = relationship("Channel", back_populates="videos")
    comments = relationship("Comment", back_populates="video", cascade="all, delete-orphan")
    likes = relationship("VideoLike", back_populates="video", cascade="all, delete-orphan")


class VideoLike(Base):
    """جدول إعجابات الفيديو: is_like=True إعجاب وFalse عدم إعجاب. قيد فريد لكل مستخدم/فيديو."""

    __tablename__ = "video_likes"
    __table_args__ = (UniqueConstraint("user_id", "video_id", name="uq_video_like"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    video_id = Column(Integer, ForeignKey("videos.id"), nullable=False)
    is_like = Column(Boolean, nullable=False)

    video = relationship("Video", back_populates="likes")


class Comment(Base):
    """جدول تعليقات الفيديو: يدعم الردود عبر parent_id (تعليق يشير إلى تعليق أب)."""

    __tablename__ = "comments"

    id = Column(Integer, primary_key=True, index=True)
    video_id = Column(Integer, ForeignKey("videos.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    parent_id = Column(Integer, ForeignKey("comments.id"), nullable=True)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    # علاقات: الفيديو وصاحب التعليق، وعلاقة ذاتية للأب/الردود (replies).
    video = relationship("Video", back_populates="comments")
    user = relationship("User", back_populates="comments")
    parent = relationship("Comment", remote_side=[id], backref="replies")


class Short(Base):
    """جدول المقاطع القصيرة (Shorts): فيديوهات قصيرة بنص توضيحي (caption)."""

    __tablename__ = "shorts"

    id = Column(Integer, primary_key=True, index=True)
    channel_id = Column(Integer, ForeignKey("channels.id"), nullable=False)
    caption = Column(Text, default="")
    file_name = Column(String(512), nullable=False)
    thumb_file = Column(String(512), nullable=True)
    views = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    # علاقات: القناة المالكة، والتعليقات والإعجابات (تُحذف تلقائياً مع المقطع).
    channel = relationship("Channel", back_populates="shorts")
    comments = relationship(
        "ShortComment",
        back_populates="short",
        cascade="all, delete-orphan",
    )
    likes = relationship(
        "ShortLike",
        back_populates="short",
        cascade="all, delete-orphan",
    )


class ShortLike(Base):
    """جدول إعجابات المقاطع القصيرة: نفس منطق VideoLike لكن للمقاطع."""

    __tablename__ = "short_likes"
    __table_args__ = (UniqueConstraint("user_id", "short_id", name="uq_short_like"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    short_id = Column(Integer, ForeignKey("shorts.id"), nullable=False)
    is_like = Column(Boolean, nullable=False)

    short = relationship("Short", back_populates="likes")


class ShortComment(Base):
    """جدول تعليقات المقاطع القصيرة: يدعم الردود عبر parent_id مثل تعليقات الفيديو."""

    __tablename__ = "short_comments"

    id = Column(Integer, primary_key=True, index=True)
    short_id = Column(Integer, ForeignKey("shorts.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    parent_id = Column(Integer, ForeignKey("short_comments.id"), nullable=True)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    # علاقات: المقطع وصاحب التعليق، وعلاقة ذاتية للأب/الردود.
    short = relationship("Short", back_populates="comments")
    user = relationship("User", back_populates="short_comments")
    parent = relationship("ShortComment", remote_side=[id], backref="replies")


class LiveStream(Base):
    """جدول البث المباشر: يخزّن حالة البث (live/ended) وعدد المشاهدين والذروة والجودة."""

    __tablename__ = "live_streams"

    id = Column(Integer, primary_key=True, index=True)
    channel_id = Column(Integer, ForeignKey("channels.id"), nullable=False)
    title = Column(String(256), nullable=False)
    description = Column(Text, default="")
    status = Column(String(16), default="live", index=True)
    quality = Column(String(16), default="720p")
    viewer_count = Column(Integer, default=0)
    peak_viewers = Column(Integer, default=0)
    started_at = Column(DateTime, default=datetime.utcnow)
    ended_at = Column(DateTime, nullable=True)

    # علاقة: القناة صاحبة البث (مع إمكانية الوصول العكسي عبر live_streams).
    channel = relationship("Channel", backref="live_streams")
