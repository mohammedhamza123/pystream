from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, engine
from app.migrations import run_migrations
from app.models import Channel, Comment, LiveStream, Short, ShortComment, ShortLike, Subscription, User, Video, VideoLike  # noqa: F401
from app.routers import auth_router, channels, dashboard, live, media, profile_router, shorts, videos


@asynccontextmanager
async def lifespan(app: FastAPI):
    # دورة حياة التطبيق: يُنفَّذ هذا الجزء مرة واحدة عند إقلاع الخادم.
    # ننشئ كل الجداول غير الموجودة في قاعدة البيانات اعتماداً على الـ models،
    # ثم نشغّل الترقيات (migrations) لإضافة الأعمدة الناقصة في القواعد القديمة.
    Base.metadata.create_all(bind=engine)
    run_migrations(engine)
    # نقطة الـ yield تعني أن التطبيق الآن جاهز ويستقبل الطلبات. ما بعدها يُنفَّذ
    # عند إيقاف الخادم (لا يوجد تنظيف هنا حالياً).
    yield


# إنشاء تطبيق FastAPI مع ربط دالة دورة الحياة أعلاه واسم التطبيق من الإعدادات.
app = FastAPI(title=settings.app_name, lifespan=lifespan)

# تفعيل CORS للسماح للواجهة الأمامية (متصفح/تطبيق) بالاتصال بالـ API.
# هنا نسمح لكل المصادر والطرق والترويسات (مناسب للتطوير).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# تسجيل كل مجموعات المسارات (routers)؛ كل راوتر يجمّع نقاط نهاية مرتبطة ببعضها.
app.include_router(auth_router.router)
app.include_router(profile_router.router)
app.include_router(channels.router)
app.include_router(shorts.router)
app.include_router(videos.router)
app.include_router(media.router)
app.include_router(dashboard.router)
app.include_router(live.router)


@app.get("/health")
def health():
    # نقطة فحص الصحة: تُستخدم للتأكد أن الخادم يعمل (للمراقبة أو اختبار الاتصال).
    return {"status": "ok", "app": settings.app_name}
