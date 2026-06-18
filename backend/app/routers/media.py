import os
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.config import settings
from app.database import get_db
from app.models import Short, Video
router = APIRouter(prefix="/media", tags=["media"])
# خريطة امتدادات الملفات إلى أنواع MIME المناسبة لبثّ الفيديو في المتصفح.
MIME = {
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".mkv": "video/x-matroska",
}

@router.get("/short/{short_id}")
def stream_short(short_id: int, db: Session = Depends(get_db)):
    """بثّ ملف مقطع قصير من القرص اعتماداً على معرّفه في قاعدة البيانات."""
    s = db.query(Short).filter(Short.id == short_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Not found")
    # التأكد من وجود الملف فعلياً على القرص.
    path = settings.shorts_dir / s.file_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Missing file")
    # تحديد نوع المحتوى من الامتداد (مع نوع افتراضي عام).
    ext = os.path.splitext(s.file_name)[1].lower()
    media_type = MIME.get(ext, "application/octet-stream")
    return FileResponse(
        path,
        media_type=media_type,
        filename=s.file_name,
    )


@router.get("/video/{video_id}")
def stream_video(video_id: int, db: Session = Depends(get_db)):
    """بثّ ملف فيديو من القرص اعتماداً على معرّفه في قاعدة البيانات."""
    v = db.query(Video).filter(Video.id == video_id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Not found")
    # التأكد من وجود الملف فعلياً على القرص.
    path = settings.videos_dir / v.file_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Missing file")
    # تحديد نوع المحتوى من الامتداد.
    ext = os.path.splitext(v.file_name)[1].lower()
    media_type = MIME.get(ext, "application/octet-stream")
    return FileResponse(
        path,
        media_type=media_type,
        filename=v.file_name,
    )


@router.get("/thumb/{file_name}")
def thumb(file_name: str):
    """إرجاع صورة مصغّرة من القرص. basename يمنع الخروج عن المجلد (path traversal)."""
    safe = os.path.basename(file_name)
    path = settings.thumbs_dir / safe
    if not path.is_file():
        raise HTTPException(status_code=404)
    return FileResponse(path)


@router.get("/avatar/{file_name}")
def avatar(file_name: str):
    """إرجاع صورة المستخدم الرمزية من القرص مع حماية من مسارات الخروج."""
    safe = os.path.basename(file_name)
    path = settings.avatars_dir / safe
    if not path.is_file():
        raise HTTPException(status_code=404)
    return FileResponse(path)
