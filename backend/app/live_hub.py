import asyncio
import json
from dataclasses import dataclass, field
from typing import Optional

from fastapi import WebSocket


@dataclass
class LiveRoom:
    """غرفة بث واحدة في الذاكرة تجمع البثّاث والمشاهدين وعملاء الدردشة.

    تُخزَّن مؤقتاً في الذاكرة (وليست في قاعدة البيانات) لأنها تمثّل حالة
    الاتصالات اللحظية عبر WebSocket.
    """

    stream_id: int
    broadcaster: Optional[WebSocket] = None
    viewers: set[WebSocket] = field(default_factory=set)
    chat_clients: set[WebSocket] = field(default_factory=set)
    # The first media chunk emitted by MediaRecorder contains the WebM
    # initialization segment (EBML header + codec config). Late-joining
    # viewers MUST receive it before any cluster chunk, otherwise the
    # MediaSource cannot decode the stream and stays on a black screen.
    header: Optional[bytes] = None
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)


class LiveHub:
    """مدير مركزي لكل غرف البث المباشر النشطة في الخادم.

    يوفّر عمليات آمنة (مع أقفال asyncio) لإضافة/إزالة البثّاث والمشاهدين
    وعملاء الدردشة، وتمرير مقاطع الفيديو والرسائل بينهم.
    """

    def __init__(self) -> None:
        # قاموس يربط معرّف البث بغرفته، وقفل عام لحماية إنشاء/حذف الغرف.
        self.rooms: dict[int, LiveRoom] = {}
        self._lock = asyncio.Lock()

    async def get_or_create(self, stream_id: int) -> LiveRoom:
        """إرجاع غرفة البث المطلوبة، وإنشاؤها إن لم تكن موجودة."""
        async with self._lock:
            if stream_id not in self.rooms:
                self.rooms[stream_id] = LiveRoom(stream_id=stream_id)
            return self.rooms[stream_id]

    async def remove_room(self, stream_id: int) -> None:
        """حذف غرفة البث من الذاكرة (عند انتهاء البث)."""
        async with self._lock:
            self.rooms.pop(stream_id, None)

    async def set_broadcaster(self, stream_id: int, ws: WebSocket) -> bool:
        """تعيين اتصال البثّاث للغرفة. تُرجع False إذا وُجد بثّاث بالفعل."""
        room = await self.get_or_create(stream_id)
        async with room.lock:
            if room.broadcaster is not None:
                return False
            room.broadcaster = ws
            room.header = None
            return True

    async def clear_broadcaster(self, stream_id: int, ws: WebSocket) -> None:
        """إزالة البثّاث من الغرفة (فقط إن كان هو نفس الاتصال المُمرَّر)."""
        room = self.rooms.get(stream_id)
        if not room:
            return
        async with room.lock:
            if room.broadcaster is ws:
                room.broadcaster = None
                room.header = None

    async def has_broadcaster(self, stream_id: int) -> bool:
        """التحقق مما إذا كانت الغرفة تحتوي على بثّاث نشط حالياً."""
        room = self.rooms.get(stream_id)
        return bool(room and room.broadcaster is not None)

    async def add_viewer(self, stream_id: int, ws: WebSocket) -> int:
        """إضافة مشاهد إلى الغرفة وإرجاع العدد الحالي للمشاهدين."""
        room = await self.get_or_create(stream_id)
        async with room.lock:
            room.viewers.add(ws)
            return len(room.viewers)

    async def remove_viewer(self, stream_id: int, ws: WebSocket) -> int:
        """إزالة مشاهد من الغرفة وإرجاع العدد المتبقي للمشاهدين."""
        room = self.rooms.get(stream_id)
        if not room:
            return 0
        async with room.lock:
            room.viewers.discard(ws)
            return len(room.viewers)

    async def get_header(self, stream_id: int) -> Optional[bytes]:
        """إرجاع مقطع التهيئة (WebM header) المخزّن لإرساله للمشاهدين الجدد."""
        room = self.rooms.get(stream_id)
        if not room:
            return None
        async with room.lock:
            return room.header

    async def relay_chunk(self, stream_id: int, data: bytes) -> None:
        """تمرير مقطع فيديو قادم من البثّاث إلى جميع المشاهدين.

        كما تُحدَّث نسخة الـ header المخزّنة عند بداية كل segment جديد، وتُزال
        أي اتصالات مشاهدين ميتة فشل الإرسال إليها.
        """
        room = self.rooms.get(stream_id)
        if not room:
            return
        async with room.lock:
            # A WebM/EBML segment begins with the magic bytes 1A 45 DF A3. Each
            # time the broadcaster (re)starts a segment it emits a fresh header
            # that carries a keyframe; cache the LATEST one so late joiners get a
            # recent, decodable starting point instead of the stale first frame.
            if data[:4] == b"\x1a\x45\xdf\xa3" or room.header is None:
                room.header = data
            targets = list(room.viewers)
        dead: list[WebSocket] = []
        for ws in targets:
            try:
                await ws.send_bytes(data)
            except Exception:
                dead.append(ws)
        for ws in dead:
            await self.remove_viewer(stream_id, ws)

    async def request_keyframe(self, stream_id: int) -> None:
        """Ask the broadcaster to emit a fresh keyframe (for a late joiner)."""
        room = self.rooms.get(stream_id)
        if not room:
            return
        async with room.lock:
            broadcaster = room.broadcaster
        if not broadcaster:
            return
        try:
            await broadcaster.send_text(json.dumps({"type": "keyframe"}))
        except Exception:
            pass

    async def add_chat(self, stream_id: int, ws: WebSocket) -> None:
        """إضافة عميل دردشة إلى الغرفة ليستقبل الرسائل."""
        room = await self.get_or_create(stream_id)
        async with room.lock:
            room.chat_clients.add(ws)

    async def remove_chat(self, stream_id: int, ws: WebSocket) -> None:
        """إزالة عميل دردشة من الغرفة عند انقطاعه."""
        room = self.rooms.get(stream_id)
        if not room:
            return
        async with room.lock:
            room.chat_clients.discard(ws)

    async def broadcast_chat(self, stream_id: int, payload: dict) -> None:
        """بث رسالة دردشة (بصيغة JSON) إلى كل عملاء الدردشة، مع تنظيف الميت منهم."""
        room = self.rooms.get(stream_id)
        if not room:
            return
        msg = json.dumps(payload, ensure_ascii=False)
        dead: list[WebSocket] = []
        async with room.lock:
            targets = list(room.chat_clients)
        for ws in targets:
            try:
                await ws.send_text(msg)
            except Exception:
                dead.append(ws)
        for ws in dead:
            await self.remove_chat(stream_id, ws)

    async def viewer_count(self, stream_id: int) -> int:
        """إرجاع عدد المشاهدين الحالي في الغرفة (صفر إن لم توجد)."""
        room = self.rooms.get(stream_id)
        if not room:
            return 0
        async with room.lock:
            return len(room.viewers)

    async def end_room(self, stream_id: int) -> None:
        """Notify every connected client that the stream ended, then drop it."""
        room = self.rooms.get(stream_id)
        if not room:
            return
        async with room.lock:
            viewers = list(room.viewers)
            chats = list(room.chat_clients)
            room.viewers.clear()
            room.chat_clients.clear()
            room.broadcaster = None
            room.header = None
        end_msg = json.dumps({"type": "ended"}, ensure_ascii=False)
        for ws in viewers:
            try:
                await ws.send_text(end_msg)
            except Exception:
                pass
            try:
                await ws.close()
            except Exception:
                pass
        for ws in chats:
            try:
                await ws.send_text(end_msg)
            except Exception:
                pass
            try:
                await ws.close()
            except Exception:
                pass
        await self.remove_room(stream_id)


# نسخة وحيدة (singleton) من مدير البث تُشارَك عبر كل نقاط نهاية البث.
live_hub = LiveHub()
