from pathlib import Path

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """إعدادات التطبيق المركزية.

    كل قيمة هنا لها قيمة افتراضية، ويمكن تجاوزها عبر متغيرات البيئة التي تبدأ
    بالبادئة ``PYSTREAM_`` (مثلاً ``PYSTREAM_SECRET_KEY``).
    """

    app_name: str = "PyStream"  # اسم التطبيق الظاهر في الواجهة والوثائق.
    secret_key: str = "change-me-in-production-use-openssl-rand-hex-32"  # المفتاح السري لتوقيع رموز JWT (يجب تغييره في الإنتاج).
    algorithm: str = "HS256"  # خوارزمية تشفير/توقيع رمز JWT.
    access_token_expire_minutes: int = 60 * 24 * 7  # مدة صلاحية رمز الدخول بالدقائق (هنا 7 أيام).

    base_dir: Path = Path(__file__).resolve().parent.parent  # مجلد مشروع الباك اند الجذري.
    storage_dir: Path = base_dir / "storage"  # المجلد الرئيسي لتخزين الملفات المرفوعة.
    videos_dir: Path = storage_dir / "videos"  # مجلد ملفات الفيديوهات.
    shorts_dir: Path = storage_dir / "shorts"  # مجلد ملفات المقاطع القصيرة (shorts).
    thumbs_dir: Path = storage_dir / "thumbnails"  # مجلد الصور المصغّرة.
    avatars_dir: Path = storage_dir / "avatars"  # مجلد صور المستخدمين الرمزية.
    database_url: str = f"sqlite:///{base_dir / 'pystream.db'}"  # رابط الاتصال بقاعدة بيانات SQLite.

    class Config:
        # البادئة المعتمدة لقراءة الإعدادات من متغيرات البيئة.
        env_prefix = "PYSTREAM_"


# إنشاء نسخة الإعدادات الوحيدة المستخدمة في كل أنحاء التطبيق.
settings = Settings()
# التأكد من وجود كل مجلدات التخزين عند الإقلاع (تُنشأ تلقائياً إن لم تكن موجودة).
settings.storage_dir.mkdir(parents=True, exist_ok=True)
settings.videos_dir.mkdir(parents=True, exist_ok=True)
settings.shorts_dir.mkdir(parents=True, exist_ok=True)
settings.thumbs_dir.mkdir(parents=True, exist_ok=True)
settings.avatars_dir.mkdir(parents=True, exist_ok=True)
