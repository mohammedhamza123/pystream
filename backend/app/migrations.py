from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


def _has_column(engine: Engine, table: str, column: str) -> bool:
    """التحقق مما إذا كان العمود ``column`` موجوداً في الجدول ``table``.

    تُرجع ``False`` إذا كان الجدول نفسه غير موجود؛ تُستخدم لتجنّب إضافة عمود
    موجود مسبقاً.
    """
    insp = inspect(engine)
    if table not in insp.get_table_names():
        return False
    return column in {c["name"] for c in insp.get_columns(table)}


def run_migrations(engine: Engine) -> None:
    """ترقيات يدوية بسيطة لقاعدة البيانات.

    SQLAlchemy ينشئ الجداول الجديدة فقط، لكنه لا يضيف أعمدة جديدة لجداول
    موجودة من قبل. هنا نضيف الأعمدة المستجدة (parent_id للردود، quality
    للبث) إلى القواعد القديمة دون فقدان البيانات.
    """
    # نفتح معاملة (transaction) واحدة لتنفيذ كل أوامر التعديل.
    with engine.begin() as conn:
        # إضافة عمود parent_id لتعليقات الفيديو لدعم الردود المتشعّبة.
        if _has_column(engine, "comments", "parent_id") is False and "comments" in inspect(engine).get_table_names():
            conn.execute(text("ALTER TABLE comments ADD COLUMN parent_id INTEGER"))
        # إضافة عمود parent_id لتعليقات المقاطع القصيرة لدعم الردود.
        if _has_column(engine, "short_comments", "parent_id") is False and "short_comments" in inspect(engine).get_table_names():
            conn.execute(text("ALTER TABLE short_comments ADD COLUMN parent_id INTEGER"))
        # إضافة عمود quality (جودة البث) للبثوث المباشرة القديمة.
        if _has_column(engine, "live_streams", "quality") is False and "live_streams" in inspect(engine).get_table_names():
            conn.execute(text("ALTER TABLE live_streams ADD COLUMN quality VARCHAR(16) DEFAULT '720p'"))
