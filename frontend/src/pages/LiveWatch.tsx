import { useEffect, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { api, getToken, liveWsUrl, mediaAvatarUrl } from "../api/client"
import type { LiveChatMessage, LiveStream } from "../api/types"
import { useAuth } from "../context/AuthContext"
import { formatCount } from "../lib/format"

type WatchStatus = "connecting" | "live" | "ended" | "error"

export function LiveWatchPage() {
  const { id } = useParams()
  const streamId = Number(id)
  const { user } = useAuth()
  const [stream, setStream] = useState<LiveStream | null>(null)
  const [chat, setChat] = useState<LiveChatMessage[]>([])
  const [chatBody, setChatBody] = useState("")
  const [status, setStatus] = useState<WatchStatus>("connecting")
  const [chatReady, setChatReady] = useState(false)
  const [showQuality, setShowQuality] = useState(false)
  const [behindLive, setBehindLive] = useState(false)

  const videoRef = useRef<HTMLVideoElement>(null)
  const mediaSourceRef = useRef<MediaSource | null>(null)
  const sourceBufferRef = useRef<SourceBuffer | null>(null)
  const queueRef = useRef<Uint8Array[]>([])
  const watchWsRef = useRef<WebSocket | null>(null)
  const chatWsRef = useRef<WebSocket | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const chatScrollRef = useRef<HTMLDivElement>(null)
  const endedRef = useRef(false)
  const didInitialSeekRef = useRef(false)

  useEffect(() => {
    if (!Number.isFinite(streamId)) return
    void api
      .liveStream(streamId)
      .then((s) => {
        setStream(s)
        if (s.status !== "live") {
          endedRef.current = true
          setStatus("ended")
        }
      })
      .catch(() => setStatus("error"))
  }, [streamId])

  useEffect(() => {
    if (!Number.isFinite(streamId) || !stream || stream.status !== "live" || endedRef.current) return

    const mime = 'video/webm; codecs="vp8,opus"'
    const video = videoRef.current
    const ms = new MediaSource()
    mediaSourceRef.current = ms
    const url = URL.createObjectURL(ms)
    objectUrlRef.current = url
    if (video) video.src = url

    const drain = () => {
      const sb = sourceBufferRef.current
      const v = videoRef.current
      if (!sb || sb.updating) return
      // Keep the buffer bounded to avoid unbounded memory growth / quota errors
      // and to keep the viewer close to the live edge.
      try {
        if (sb.buffered.length > 0) {
          const start = sb.buffered.start(0)
          const end = sb.buffered.end(sb.buffered.length - 1)
          const keepFrom = (v ? v.currentTime : end) - 10
          if (keepFrom - start > 15) {
            sb.remove(start, keepFrom)
            return
          }
        }
      } catch {
        /* remove can throw if state changed; ignore */
      }
      const chunk = queueRef.current.shift()
      if (!chunk) return
      try {
        sb.appendBuffer(chunk as BufferSource)
      } catch (e) {
        if (e instanceof DOMException && e.name === "QuotaExceededError") {
          // Buffer is full: drop the oldest data and retry on the next tick.
          queueRef.current.unshift(chunk)
          try {
            if (sb.buffered.length > 0) {
              const start = sb.buffered.start(0)
              const end = sb.buffered.end(sb.buffered.length - 1)
              sb.remove(start, Math.max(start, end - 8))
            }
          } catch {
            /* ignore */
          }
        }
      }
    }

    ms.addEventListener("sourceopen", () => {
      if (sourceBufferRef.current) return
      if (!MediaSource.isTypeSupported(mime)) {
        setStatus("error")
        return
      }
      try {
        const sb = ms.addSourceBuffer(mime)
        sb.mode = "sequence"
        sourceBufferRef.current = sb
        sb.addEventListener("updateend", drain)
        drain()
      } catch {
        setStatus("error")
      }
    })

    const connectWatch = () => {
      const watchWs = new WebSocket(liveWsUrl(`/live/ws/${streamId}/watch`))
      watchWs.binaryType = "arraybuffer"
      watchWsRef.current = watchWs

      watchWs.onopen = () => {
        if (!endedRef.current) setStatus("live")
      }
      watchWs.onmessage = (ev) => {
        if (typeof ev.data === "string") {
          try {
            const ctrl = JSON.parse(ev.data) as { type?: string }
            if (ctrl.type === "ended") {
              endedRef.current = true
              setStatus("ended")
            }
          } catch {
            /* ignore */
          }
          return
        }
        queueRef.current.push(new Uint8Array(ev.data as ArrayBuffer))
        drain()
        const v = videoRef.current
        if (v && v.paused) void v.play().catch(() => {})
      }
      watchWs.onclose = () => {
        if (endedRef.current) {
          setStatus("ended")
          return
        }
        // Unexpected drop while still live: try once to reconnect.
        window.setTimeout(() => {
          if (!endedRef.current && watchWsRef.current === watchWs) {
            void api
              .liveStream(streamId)
              .then((s) => {
                if (s.status === "live") connectWatch()
                else {
                  endedRef.current = true
                  setStatus("ended")
                }
              })
              .catch(() => setStatus("ended"))
          }
        }, 1500)
      }
    }
    connectWatch()

    const token = getToken()
    const chatUrl = token
      ? liveWsUrl(`/live/ws/${streamId}/chat?token=${encodeURIComponent(token)}`)
      : liveWsUrl(`/live/ws/${streamId}/chat`)
    const chatWs = new WebSocket(chatUrl)
    chatWsRef.current = chatWs
    chatWs.onopen = () => setChatReady(true)
    chatWs.onclose = () => setChatReady(false)
    chatWs.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as LiveChatMessage & { type?: string }
        if (parsed.type === "ended") return
        setChat((prev) => [...prev.slice(-199), parsed])
      } catch {
        /* ignore */
      }
    }

    // Maintain a small, steady buffer cushion (~2s) so playback stays smooth.
    // Instead of jumping to the live edge repeatedly (which causes stutter), we
    // gently adjust playback rate to converge on the target latency.
    didInitialSeekRef.current = false
    const TARGET = 2
    const liveSync = window.setInterval(() => {
      const v = videoRef.current
      const sb = sourceBufferRef.current
      if (!v || !sb || sb.buffered.length === 0) return
      const start = sb.buffered.start(0)
      const end = sb.buffered.end(sb.buffered.length - 1)

      // Once enough is buffered, jump once to start near the live edge.
      if (!didInitialSeekRef.current && end - start > TARGET) {
        if (!sb.updating) {
          try {
            v.currentTime = Math.max(start, end - TARGET)
          } catch {
            /* ignore */
          }
        }
        didInitialSeekRef.current = true
        void v.play().catch(() => {})
        return
      }

      const lag = end - v.currentTime
      if (v.paused && lag > 0.3) void v.play().catch(() => {})

      if (lag > 10) {
        // Far behind (e.g. after a stall or tab switch): snap back near live.
        if (!sb.updating) {
          try {
            v.currentTime = end - TARGET
          } catch {
            /* ignore */
          }
        }
        v.playbackRate = 1
        setBehindLive(false)
      } else if (lag > TARGET + 1.5) {
        // Slightly behind: speed up gently to catch up without a visible jump.
        v.playbackRate = 1.07
        setBehindLive(lag > 6)
      } else {
        v.playbackRate = 1
        setBehindLive(false)
      }
    }, 1000)

    const poll = window.setInterval(() => {
      void api
        .liveStream(streamId)
        .then((s) => {
          setStream((prev) => (prev ? { ...prev, viewer_count: s.viewer_count, status: s.status } : s))
          if (s.status !== "live") {
            endedRef.current = true
            setStatus("ended")
          }
        })
        .catch(() => {})
    }, 10000)

    return () => {
      window.clearInterval(poll)
      window.clearInterval(liveSync)
      watchWsRef.current?.close()
      chatWs.close()
      try {
        if (ms.readyState === "open") ms.endOfStream()
      } catch {
        /* ignore */
      }
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = null
      }
      sourceBufferRef.current = null
      mediaSourceRef.current = null
      queueRef.current = []
    }
  }, [streamId, stream?.status])

  useEffect(() => {
    const el = chatScrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [chat])

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault()
    const body = chatBody.trim()
    if (!body || !chatWsRef.current || chatWsRef.current.readyState !== WebSocket.OPEN) return
    chatWsRef.current.send(JSON.stringify({ content: body }))
    setChatBody("")
  }

  const jumpToLive = () => {
    const v = videoRef.current
    const sb = sourceBufferRef.current
    if (v && sb && sb.buffered.length > 0) {
      try {
        v.currentTime = sb.buffered.end(sb.buffered.length - 1) - 0.5
        void v.play().catch(() => {})
        setBehindLive(false)
      } catch {
        /* ignore */
      }
    }
  }

  if (!Number.isFinite(streamId)) {
    return <p className="text-slate-400">رابط غير صالح</p>
  }

  if (!stream) {
    return <p className="text-slate-400">جاري التحميل...</p>
  }

  return (
    <div className="max-w-6xl mx-auto grid lg:grid-cols-[1fr_320px] gap-6">
      <div>
        <div className="rounded-2xl overflow-hidden border border-slate-800 bg-black shadow-2xl relative">
          <video
            ref={videoRef}
            controls
            autoPlay
            playsInline
            className="w-full aspect-video max-h-[70vh] bg-black"
          />

          {status === "connecting" ? (
            <div className="absolute inset-0 flex items-center justify-center bg-black/70 pointer-events-none">
              <p className="text-sm text-slate-300">جاري الاتصال بالبث...</p>
            </div>
          ) : null}
          {status === "error" ? (
            <div className="absolute inset-0 flex items-center justify-center bg-black/80 pointer-events-none">
              <p className="text-sm text-rose-300">المتصفح لا يدعم تشغيل هذا البث</p>
            </div>
          ) : null}
          {status === "ended" ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 pointer-events-none gap-2">
              <p className="text-lg font-semibold text-slate-200">انتهى البث المباشر</p>
              <p className="text-sm text-slate-500">شكراً للمشاهدة</p>
            </div>
          ) : null}

          {status === "live" ? (
            <span className="absolute top-4 start-4 flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-xs font-bold">
              <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
              مباشر · {formatCount(stream.viewer_count)} مشاهد
            </span>
          ) : null}

          {status === "live" ? (
            <div className="absolute top-4 end-4">
              <button
                type="button"
                onClick={() => setShowQuality((v) => !v)}
                className="flex items-center gap-1.5 rounded-full bg-black/60 hover:bg-black/80 px-3 py-1 text-xs font-medium"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" />
                </svg>
                {stream.quality}
              </button>
              {showQuality ? (
                <div className="absolute end-0 mt-2 w-44 rounded-xl border border-slate-700 bg-slate-900 shadow-xl overflow-hidden text-sm">
                  <div className="px-3 py-2 text-xs text-slate-500 border-b border-slate-800">الجودة</div>
                  <button
                    type="button"
                    onClick={() => setShowQuality(false)}
                    className="w-full text-start px-3 py-2 hover:bg-slate-800 flex items-center justify-between"
                  >
                    <span>{stream.quality} (المصدر)</span>
                    <span className="text-rose-400">●</span>
                  </button>
                  <p className="px-3 py-2 text-[11px] text-slate-500 leading-relaxed">
                    يُبَث بجودة المصدر التي اختارها صاحب البث.
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          {status === "live" && behindLive ? (
            <button
              type="button"
              onClick={jumpToLive}
              className="absolute bottom-16 end-4 flex items-center gap-1.5 rounded-full bg-rose-600 hover:bg-rose-500 px-3 py-1.5 text-xs font-semibold shadow-lg"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              العودة للبث المباشر
            </button>
          ) : null}
        </div>

        <div className="mt-4">
          <h1 className="text-xl font-bold">{stream.title}</h1>
          {stream.description ? (
            <p className="text-sm text-slate-400 mt-2 whitespace-pre-wrap">{stream.description}</p>
          ) : null}
          <div className="flex items-center gap-3 mt-3">
            <Link to={`/c/${stream.channel_handle}`} className="flex items-center gap-2 hover:text-sky-400">
              {mediaAvatarUrl(stream.owner_avatar) ? (
                <img src={mediaAvatarUrl(stream.owner_avatar)!} alt="" className="h-9 w-9 rounded-full object-cover" />
              ) : (
                <span className="h-9 w-9 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-sm font-bold">
                  {stream.owner_username.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="font-medium">{stream.channel_name}</span>
            </Link>
          </div>
        </div>
      </div>

      <aside className="rounded-2xl border border-slate-800 bg-slate-900/50 flex flex-col h-[min(70vh,520px)]">
        <div className="px-4 py-3 border-b border-slate-800 font-semibold text-sm flex items-center justify-between">
          <span>الدردشة المباشرة</span>
          <span className="text-xs text-slate-500">{chat.length ? `${chat.length} رسالة` : ""}</span>
        </div>
        <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-3 space-y-2">
          {chat.map((m, i) => (
            <div key={i} className="text-sm flex items-start gap-2">
              {mediaAvatarUrl(m.avatar_url) ? (
                <img src={mediaAvatarUrl(m.avatar_url)!} alt="" className="h-6 w-6 rounded-full object-cover mt-0.5 shrink-0" />
              ) : (
                <span className="h-6 w-6 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-[10px] font-bold mt-0.5 shrink-0">
                  {m.username.slice(0, 1).toUpperCase()}
                </span>
              )}
              <p className="leading-snug">
                <span className="font-medium text-sky-400">{m.username}</span>
                <span className="text-slate-300 ms-2">{m.content}</span>
              </p>
            </div>
          ))}
          {!chat.length ? (
            <p className="text-xs text-slate-600 text-center py-8">لا رسائل بعد — كن أول من يتحدث!</p>
          ) : null}
        </div>
        <form onSubmit={sendChat} className="p-3 border-t border-slate-800 flex gap-2">
          <input
            value={chatBody}
            onChange={(e) => setChatBody(e.target.value)}
            maxLength={500}
            placeholder={
              !user ? "سجّل الدخول للدردشة" : status === "ended" ? "انتهى البث" : "اكتب رسالة..."
            }
            disabled={!user || status === "ended" || !chatReady}
            className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!user || status === "ended" || !chatReady}
            className="rounded-lg bg-sky-600 hover:bg-sky-500 px-3 text-sm font-medium disabled:opacity-50"
          >
            إرسال
          </button>
        </form>
      </aside>
    </div>
  )
}
