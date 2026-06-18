from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class Token(BaseModel):
    """رمز الدخول المُعاد للعميل بعد التسجيل أو تسجيل الدخول."""

    access_token: str
    token_type: str = "bearer"


class UserCreate(BaseModel):
    """بيانات إنشاء حساب جديد مع قيود التحقق على الطول والبريد."""

    email: EmailStr
    username: str = Field(min_length=2, max_length=64)
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    """بيانات تسجيل الدخول (بريد وكلمة مرور)."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserPublic(BaseModel):
    """التمثيل العام لبيانات المستخدم المُعادة للعميل (دون كلمة المرور)."""

    id: int
    email: str
    username: str
    avatar_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class UserProfilePublic(BaseModel):
    """نسخة مختصرة من بيانات المستخدم تُستخدم في صفحة الملف الشخصي."""

    id: int
    username: str
    avatar_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ChannelPublic(BaseModel):
    """التمثيل العام للقناة مع إحصاءات محسوبة (مشتركون/فيديوهات/مقاطع) وحالة الاشتراك."""

    id: int
    user_id: int
    name: str
    handle: str
    description: str
    banner_url: Optional[str] = None
    owner_username: str = ""
    owner_avatar: Optional[str] = None
    subscriber_count: int = 0
    video_count: int = 0
    short_count: int = 0
    created_at: datetime
    subscribed: Optional[bool] = None

    class Config:
        from_attributes = True


class ProfilePublic(BaseModel):
    """ملف شخصي كامل يجمع بيانات المستخدم وقناته."""

    user: UserProfilePublic
    channel: ChannelPublic


class ChannelCreate(BaseModel):
    """بيانات إنشاء قناة؛ المعرّف (handle) يُقيَّد بأحرف وأرقام وشرطة سفلية فقط."""

    name: str = Field(min_length=1, max_length=128)
    handle: str = Field(min_length=2, max_length=64, pattern=r"^[a-zA-Z0-9_]+$")
    description: str = ""


class ChannelUpdate(BaseModel):
    """حقول تحديث القناة الاختيارية (يُحدَّث ما يُرسَل فقط)."""

    name: Optional[str] = Field(None, min_length=1, max_length=128)
    description: Optional[str] = None


class VideoCreate(BaseModel):
    """بيانات إنشاء فيديو مع التحقق من مستوى المهارة ومدة الفيديو."""

    title: str = Field(min_length=1, max_length=512)
    description: str = ""
    skill_level: str = Field(default="any", pattern=r"^(beginner|intermediate|advanced|any)$")
    code_language: Optional[str] = Field(default=None, max_length=64)
    tags: str = ""
    duration_hint_sec: int = Field(default=0, ge=0, le=86400)


class VideoPublic(BaseModel):
    """التمثيل العام للفيديو مع بيانات القناة وعدّادات الإعجاب وحالة إعجاب المستخدم."""

    id: int
    channel_id: int
    title: str
    description: str
    file_name: str
    thumb_file: Optional[str] = None
    duration_hint_sec: int
    views: int
    skill_level: str
    code_language: Optional[str] = None
    tags: list[str] = []
    created_at: datetime
    channel_handle: str = ""
    channel_name: str = ""
    likes_count: int = 0
    dislikes_count: int = 0
    user_like: Optional[bool] = None

    class Config:
        from_attributes = True


class CommentCreate(BaseModel):
    """بيانات إنشاء تعليق؛ parent_id اختياري للرد على تعليق آخر."""

    content: str = Field(min_length=1, max_length=4000)
    parent_id: Optional[int] = None


class CommentPublic(BaseModel):
    """التمثيل العام للتعليق مع قائمة الردود المتداخلة (replies)."""

    id: int
    video_id: int
    user_id: int
    username: str
    avatar_url: Optional[str] = None
    parent_id: Optional[int] = None
    content: str
    created_at: datetime
    replies: list["CommentPublic"] = []

    class Config:
        from_attributes = True


class ShortCreate(BaseModel):
    """بيانات إنشاء مقطع قصير (النص التوضيحي فقط، والملف يُرسَل منفصلاً)."""

    caption: str = Field(default="", max_length=2000)


class ShortPublic(BaseModel):
    """التمثيل العام للمقطع القصير مع بيانات القناة وعدّادات الإعجاب."""

    id: int
    channel_id: int
    caption: str
    file_name: str
    thumb_file: Optional[str] = None
    views: int
    created_at: datetime
    channel_handle: str = ""
    channel_name: str = ""
    channel_owner_username: str = ""
    likes_count: int = 0
    dislikes_count: int = 0
    user_like: Optional[bool] = None

    class Config:
        from_attributes = True


class ShortCommentPublic(BaseModel):
    """التمثيل العام لتعليق المقطع القصير مع الردود المتداخلة."""

    id: int
    short_id: int
    user_id: int
    username: str
    avatar_url: Optional[str] = None
    parent_id: Optional[int] = None
    content: str
    created_at: datetime
    replies: list["ShortCommentPublic"] = []

    class Config:
        from_attributes = True


class DashboardVideoStat(BaseModel):
    """إحصاءات فيديو واحد في لوحة تحكم صانع المحتوى."""

    id: int
    title: str
    views: int
    likes_count: int
    created_at: datetime


class DashboardShortStat(BaseModel):
    """إحصاءات مقطع قصير واحد في لوحة التحكم."""

    id: int
    caption: str
    views: int
    likes_count: int
    created_at: datetime


class DashboardCommentStat(BaseModel):
    """عنصر تعليق حديث في لوحة التحكم مع نوع المحتوى المستهدف وعنوانه."""

    id: int
    content: str
    username: str
    target_type: str
    target_title: str
    created_at: datetime


class CreatorDashboard(BaseModel):
    """ملخّص لوحة تحكم صانع المحتوى: إجماليات وقوائم بأفضل وأحدث المحتوى."""

    channel_name: str
    channel_handle: str
    subscriber_count: int
    video_count: int
    short_count: int
    total_views: int
    total_likes: int
    live_streams_total: int
    top_videos: list[DashboardVideoStat]
    recent_videos: list[DashboardVideoStat]
    top_shorts: list[DashboardShortStat]
    recent_comments: list[DashboardCommentStat]


class LiveStreamCreate(BaseModel):
    """بيانات بدء بث مباشر مع التحقق من قيمة الجودة المسموح بها."""

    title: str = Field(min_length=1, max_length=256)
    description: str = ""
    quality: str = Field(default="720p", pattern=r"^(1080p|720p|480p|360p)$")


class LiveStreamPublic(BaseModel):
    """التمثيل العام للبث المباشر مع بيانات القناة والمالك وحالة البث."""

    id: int
    channel_id: int
    channel_handle: str
    channel_name: str
    owner_username: str
    owner_avatar: Optional[str] = None
    title: str
    description: str
    status: str
    quality: str = "720p"
    viewer_count: int
    peak_viewers: int
    started_at: datetime
    ended_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class LiveChatMessage(BaseModel):
    """رسالة دردشة واحدة في البث المباشر (المرسِل ومحتواها ووقتها)."""

    username: str
    avatar_url: Optional[str] = None
    content: str
    at: datetime


# إعادة بناء النماذج ذاتية الإشارة (التعليقات تحوي ردوداً من نفس النوع)
# حتى تتعرّف Pydantic على المرجع الأمامي "CommentPublic" داخل replies.
CommentPublic.model_rebuild()
ShortCommentPublic.model_rebuild()
