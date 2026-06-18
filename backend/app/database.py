from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.config import settings

# محرك SQLAlchemy المسؤول عن الاتصال الفعلي بقاعدة البيانات.
# الخيار check_same_thread=False ضروري لـ SQLite كي يُسمح باستخدام الاتصال
# عبر خيوط (threads) مختلفة كما يحدث في خادم الويب.
engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False},
)
# مصنع الجلسات: كل طلب يحصل على جلسة جديدة للتعامل مع قاعدة البيانات.
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
# الصنف الأساسي الذي ترث منه كل نماذج الجداول (models).
Base = declarative_base()


def get_db():
    """تبعية (dependency) توفّر جلسة قاعدة بيانات لكل طلب ثم تغلقها تلقائياً.

    تُستخدم مع ``Depends(get_db)`` في نقاط النهاية؛ بنية try/finally تضمن إغلاق
    الجلسة حتى لو حدث خطأ أثناء معالجة الطلب لتفادي تسرّب الاتصالات.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
