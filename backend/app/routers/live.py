import json
from datetime import datetime
from typing import Annotated, Optional

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from sqlalchemy.orm import Session, joinedload

from app.auth import decode_token
from app.database import SessionLocal, get_db
from app.dependencies import get_current_user, get_current_user_optional
from app.live_hub import live_hub
from app.models import Channel, LiveStream, User
from app.schemas import LiveStreamCreate, LiveStreamPublic

router = APIRouter(prefix="/live", tags=["live"])


def _to_public(stream: LiveStream) -> LiveStreamPublic:
    """تحويل صف البث من قاعدة البيانات إلى نموذج عام مع بيانات القناة والمالك."""
    ch = stream.channel
    owner = ch.owner if ch else None
    return LiveStreamPublic(
        id=stream.id,
        channel_id=stream.channel_id,
        channel_handle=ch.handle if ch else "",
        channel_name=ch.name if ch else "",
        owner_username=owner.username if owner else "",
        owner_avatar=owner.avatar_url if owner else None,
        title=stream.title,
        description=stream.description or "",
        status=stream.status,
        quality=stream.quality or "720p",
        viewer_count=stream.viewer_count or 0,
        peak_viewers=stream.peak_viewers or 0,
        started_at=stream.started_at,
        ended_at=stream.ended_at,
    )


def _user_from_token(token: Optional[str], db: Session) -> Optional[User]:
    """جلب المستخدم من رمز نصي يُمرَّر عبر استعلام WebSocket (لا تُتاح فيه الترويسات).

    تُرجع ``None`` للزوّار أو إن كان الرمز غير صالح.
    """
    if not token:
        return None
    uid = decode_token(token)
    if uid is None:
        return None
    try:
        return db.query(User).filter(User.id == int(uid)).first()
    except ValueError:
        return None


@router.get("", response_model=list[LiveStreamPublic])
def list_live_streams(
    db: Annotated[Session, Depends(get_db)],
    status_filter: str = Query("live", alias="status"),
):
    """عرض قائمة البثوث حسب الحالة (افتراضياً البثوث المباشرة الحالية)."""
    q = (
        db.query(LiveStream)
        .options(joinedload(LiveStream.channel).joinedload(Channel.owner))
        .filter(LiveStream.status == status_filter)
        .order_by(LiveStream.started_at.desc())
    )
    return [_to_public(s) for s in q.all()]


@router.get("/{stream_id}", response_model=LiveStreamPublic)
def get_stream(stream_id: int, db: Annotated[Session, Depends(get_db)]):
    """جلب تفاصيل بث واحد بمعرّفه، أو خطأ 404 إن لم يوجد."""
    s = (
        db.query(LiveStream)
        .options(joinedload(LiveStream.channel).joinedload(Channel.owner))
        .filter(LiveStream.id == stream_id)
        .first()
    )
    if not s:
        raise HTTPException(status_code=404, detail="Stream not found")
    return _to_public(s)


@router.post("", response_model=LiveStreamPublic, status_code=status.HTTP_201_CREATED)
def start_stream(
    body: LiveStreamCreate,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
):
    """بدء بث مباشر جديد لقناة المستخدم؛ يُمنع وجود أكثر من بث نشط في الوقت ذاته."""
    ch = db.query(Channel).filter(Channel.user_id == user.id).first()
    if not ch:
        raise HTTPException(status_code=400, detail="Channel missing")
    # منع بدء بث جديد إذا كان لدى القناة بث نشط بالفعل.
    existing = (
        db.query(LiveStream)
        .filter(LiveStream.channel_id == ch.id, LiveStream.status == "live")
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="You already have an active stream")
    row = LiveStream(
        channel_id=ch.id,
        title=body.title.strip(),
        description=body.description,
        status="live",
        quality=body.quality,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    s = (
        db.query(LiveStream)
        .options(joinedload(LiveStream.channel).joinedload(Channel.owner))
        .filter(LiveStream.id == row.id)
        .first()
    )
    return _to_public(s or row)


@router.post("/{stream_id}/end")
async def end_stream(
    stream_id: int,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[User, Depends(get_current_user)],
):
    """إنهاء بث مباشر يملكه المستخدم: تحديث الحالة في القاعدة وإغلاق الغرفة في الذاكرة."""
    s = (
        db.query(LiveStream)
        .options(joinedload(LiveStream.channel))
        .filter(LiveStream.id == stream_id)
        .first()
    )
    if not s:
        raise HTTPException(status_code=404, detail="Stream not found")
    ch = s.channel
    # التأكد أن صاحب الطلب هو مالك القناة صاحبة البث.
    if not ch or ch.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not your stream")
    s.status = "ended"
    s.ended_at = datetime.utcnow()
    s.viewer_count = 0
    db.commit()
    await live_hub.end_room(stream_id)
    return {"ok": True}


@router.websocket("/ws/{stream_id}/broadcast")
async def ws_broadcast(stream_id: int, websocket: WebSocket, token: str = Query(...)):
    """قناة WebSocket للبثّاث: يستقبل مقاطع الفيديو منه ويمرّرها للمشاهدين.

    خطوات الأمان: مصادقة الرمز، التأكد أن البث نشط وأنه يملكه المستخدم، ثم
    تثبيته بثّاثاً وحيداً للغرفة. عند انقطاعه يُنهى البث تلقائياً.
    """
    await websocket.accept()
    db = SessionLocal()
    try:
        # مصادقة البثّاث؛ كود 4001 = غير مصرّح.
        user = _user_from_token(token, db)
        if not user:
            await websocket.close(code=4001)
            return
        s = (
            db.query(LiveStream)
            .options(joinedload(LiveStream.channel))
            .filter(LiveStream.id == stream_id, LiveStream.status == "live")
            .first()
        )
        # كود 4003 = البث غير موجود/غير نشط أو لا يملكه المستخدم.
        if not s or not s.channel or s.channel.user_id != user.id:
            await websocket.close(code=4003)
            return
        # كود 4002 = يوجد بثّاث آخر بالفعل لهذه الغرفة.
        ok = await live_hub.set_broadcaster(stream_id, websocket)
        if not ok:
            await websocket.close(code=4002)
            return
        try:
            # الحلقة الرئيسية: استقبال مقاطع الفيديو وتمريرها للمشاهدين باستمرار.
            while True:
                data = await websocket.receive_bytes()
                await live_hub.relay_chunk(stream_id, data)
        except WebSocketDisconnect:
            pass
        finally:
            await live_hub.clear_broadcaster(stream_id, websocket)
            # If the broadcaster dropped without explicitly ending, close the
            # stream so viewers are notified instead of staring at a frozen feed.
            fresh = SessionLocal()
            try:
                row = (
                    fresh.query(LiveStream)
                    .filter(LiveStream.id == stream_id)
                    .first()
                )
                if row and row.status == "live":
                    row.status = "ended"
                    row.ended_at = datetime.utcnow()
                    row.viewer_count = 0
                    fresh.commit()
                    await live_hub.end_room(stream_id)
            finally:
                fresh.close()
    finally:
        db.close()


@router.websocket("/ws/{stream_id}/watch")
async def ws_watch(stream_id: int, websocket: WebSocket):
    """قناة WebSocket للمشاهد: ينضم للغرفة ويستقبل مقاطع الفيديو المباشرة.

    يُحدِّث عدّاد المشاهدين وذروتهم، ويُرسل للمنضمّ متأخراً مقطع التهيئة ويطلب
    لقطة مفتاحية حتى لا يبقى على شاشة مجمّدة.
    """
    await websocket.accept()
    db = SessionLocal()
    try:
        # كود 4004 = البث غير موجود أو انتهى.
        s = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
        if not s or s.status != "live":
            await websocket.close(code=4004)
            return
        # تسجيل المشاهد وتحديث العدّاد وذروة المشاهدة.
        count = await live_hub.add_viewer(stream_id, websocket)
        s.viewer_count = count
        if count > (s.peak_viewers or 0):
            s.peak_viewers = count
        db.commit()
        # Replay the cached initialization segment so a viewer that joined
        # mid-stream can actually decode the incoming clusters.
        header = await live_hub.get_header(stream_id)
        if header:
            try:
                await websocket.send_bytes(header)
            except Exception:
                pass
        # Ask the broadcaster for a fresh keyframe so this late joiner starts
        # from a live frame instead of freezing on the stale first frame.
        await live_hub.request_keyframe(stream_id)
        try:
            # نبقى في انتظار حتى ينقطع المشاهد؛ المقاطع تصله عبر relay_chunk.
            while True:
                await websocket.receive_text()
        except WebSocketDisconnect:
            pass
        finally:
            # عند الانقطاع: إزالة المشاهد وتحديث العدّاد في قاعدة البيانات.
            count = await live_hub.remove_viewer(stream_id, websocket)
            s2 = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
            if s2:
                s2.viewer_count = count
                db.commit()
    finally:
        db.close()


@router.websocket("/ws/{stream_id}/chat")
async def ws_chat(stream_id: int, websocket: WebSocket, token: Optional[str] = Query(None)):
    """قناة WebSocket لدردشة البث: تستقبل رسائل المستخدمين وتبثّها للجميع.

    تسمح للزوّار بالقراءة (يظهرون باسم "زائر")، وتتجاهل الرسائل الفارغة أو
    التي تتجاوز 500 حرف أو غير الصالحة بصيغة JSON.
    """
    await websocket.accept()
    db = SessionLocal()
    try:
        # كود 4004 = البث غير موجود أو انتهى.
        s = db.query(LiveStream).filter(LiveStream.id == stream_id).first()
        if not s or s.status != "live":
            await websocket.close(code=4004)
            return
        # تحديد هوية المُرسِل (مستخدم مسجّل أو زائر).
        user = _user_from_token(token, db)
        username = user.username if user else "زائر"
        avatar = user.avatar_url if user else None
        await live_hub.add_chat(stream_id, websocket)
        try:
            while True:
                raw = await websocket.receive_text()
                # تجاهل الرسائل غير الصالحة بصيغة JSON.
                try:
                    data = json.loads(raw)
                except json.JSONDecodeError:
                    continue
                # تنظيف المحتوى وتجاهل الفارغ أو الطويل جداً.
                content = str(data.get("content", "")).strip()
                if not content or len(content) > 500:
                    continue
                await live_hub.broadcast_chat(
                    stream_id,
                    {
                        "username": username,
                        "avatar_url": avatar,
                        "content": content,
                        "at": datetime.utcnow().isoformat(),
                    },
                )
        except WebSocketDisconnect:
            pass
        finally:
            await live_hub.remove_chat(stream_id, websocket)
    finally:
        db.close()
