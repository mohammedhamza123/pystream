import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import { api, getToken, liveWsUrl } from "../api/client"
import type { LiveStream } from "../api/types"

export type QualityKey = "1080p" | "720p" | "480p" | "360p"
export type SourceKey = "camera" | "screen"

export const QUALITY: Record<
  QualityKey,
  { label: string; width: number; height: number; bitrate: number }
> = {
  "1080p": { label: "1080p · عالية جداً", width: 1920, height: 1080, bitrate: 4_500_000 },
  "720p": { label: "720p · عالية", width: 1280, height: 720, bitrate: 2_500_000 },
  "480p": { label: "480p · متوسطة", width: 854, height: 480, bitrate: 1_200_000 },
  "360p": { label: "360p · منخفضة", width: 640, height: 360, bitrate: 700_000 },
}

type WsStatus = "connecting" | "online" | "offline"

type StartOptions = {
  title: string
  description: string
  quality: QualityKey
  source: SourceKey
}

type BroadcastContextValue = {
  stream: LiveStream | null
  live: boolean
  starting: boolean
  error: string | null
  viewerCount: number
  micOn: boolean
  camOn: boolean
  elapsed: number
  source: SourceKey
  wsStatus: WsStatus
  mediaStream: MediaStream | null
  start: (opts: StartOptions) => Promise<boolean>
  end: () => Promise<void>
  toggleMic: () => void
  toggleCam: () => void
}

const BroadcastContext = createContext<BroadcastContextValue | null>(null)

// The viewer declares a fixed `video/webm; codecs="vp8,opus"` SourceBuffer, so
// the broadcast must always be VP8 video + Opus audio for playback to work.
function buildRecorder(media: MediaStream, bitrate: number): MediaRecorder {
  const candidates = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm"]
  let lastErr: unknown = null
  for (const mimeType of candidates) {
    if (!MediaRecorder.isTypeSupported(mimeType)) continue
    try {
      return new MediaRecorder(media, { mimeType, videoBitsPerSecond: bitrate })
    } catch (e) {
      lastErr = e
    }
  }
  try {
    return new MediaRecorder(media)
  } catch (e) {
    throw lastErr ?? e
  }
}

function createSilentAudioTrack(ctx: AudioContext): MediaStreamTrack {
  const dst = ctx.createMediaStreamDestination()
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  gain.gain.value = 0
  osc.connect(gain)
  gain.connect(dst)
  osc.start()
  return dst.stream.getAudioTracks()[0]
}

export function BroadcastProvider({ children }: { children: React.ReactNode }) {
  const [stream, setStream] = useState<LiveStream | null>(null)
  const [live, setLive] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [viewerCount, setViewerCount] = useState(0)
  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(true)
  const [elapsed, setElapsed] = useState(0)
  const [source, setSource] = useState<SourceKey>("camera")
  const [wsStatus, setWsStatus] = useState<WsStatus>("connecting")
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const mediaRef = useRef<MediaStream | null>(null)
  const recordingActiveRef = useRef(false)
  const lastKeyframeRef = useRef(0)

  const teardown = useCallback(() => {
    recordingActiveRef.current = false
    try {
      if (recorderRef.current) recorderRef.current.onstop = null
      recorderRef.current?.stop()
    } catch {
      /* ignore */
    }
    mediaRef.current?.getTracks().forEach((t) => t.stop())
    wsRef.current?.close()
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    recorderRef.current = null
    wsRef.current = null
    mediaRef.current = null
    setMediaStream(null)
  }, [])

  const captureMedia = useCallback(
    async (opts: StartOptions): Promise<MediaStream> => {
      const q = QUALITY[opts.quality]
      let videoTrack: MediaStreamTrack | undefined
      let audioTrack: MediaStreamTrack | undefined

      if (opts.source === "screen") {
        if (!navigator.mediaDevices?.getDisplayMedia) {
          throw new Error("متصفحك لا يدعم مشاركة الشاشة")
        }
        const display = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 30 } },
          audio: true,
        })
        videoTrack = display.getVideoTracks()[0]
        audioTrack = display.getAudioTracks()[0]
        if (!audioTrack) {
          try {
            const mic = await navigator.mediaDevices.getUserMedia({ audio: true })
            audioTrack = mic.getAudioTracks()[0]
          } catch {
            /* broadcasting screen without audio is acceptable */
          }
        }
      } else {
        let cam: MediaStream
        try {
          cam = await navigator.mediaDevices.getUserMedia({
            video: {
              width: { ideal: q.width },
              height: { ideal: q.height },
              frameRate: { ideal: 30 },
              facingMode: "user",
            },
            audio: { echoCancellation: true, noiseSuppression: true },
          })
        } catch (e) {
          if (e instanceof DOMException && e.name === "NotFoundError") {
            cam = await navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: q.width }, height: { ideal: q.height }, facingMode: "user" },
            })
          } else {
            throw e
          }
        }
        videoTrack = cam.getVideoTracks()[0]
        audioTrack = cam.getAudioTracks()[0]
      }

      if (!videoTrack) throw new Error("تعذّر الحصول على مصدر الفيديو")
      try {
        videoTrack.contentHint = opts.source === "screen" ? "detail" : "motion"
      } catch {
        /* best-effort */
      }
      if (!audioTrack) {
        const ctx = new AudioContext()
        audioCtxRef.current = ctx
        audioTrack = createSilentAudioTrack(ctx)
      }
      return new MediaStream([videoTrack, audioTrack])
    },
    [],
  )

  const end = useCallback(async () => {
    const current = stream
    teardown()
    setLive(false)
    if (current) {
      await api.endLive(current.id).catch(() => {})
    }
  }, [stream, teardown])

  const start = useCallback(
    async (opts: StartOptions): Promise<boolean> => {
      setError(null)
      if (!opts.title.trim()) {
        setError("أدخل عنوان البث")
        return false
      }
      setStarting(true)
      setSource(opts.source)
      let created: LiveStream | null = null
      try {
        const media = await captureMedia(opts)
        mediaRef.current = media
        setMediaStream(media)
        setMicOn(media.getAudioTracks().some((t) => t.enabled))
        setCamOn(media.getVideoTracks().some((t) => t.enabled))

        created = await api.startLive(opts.title.trim(), opts.description, opts.quality)

        const token = getToken()
        if (!token) throw new Error("الرجاء تسجيل الدخول")

        setWsStatus("connecting")
        const ws = new WebSocket(
          liveWsUrl(`/live/ws/${created.id}/broadcast?token=${encodeURIComponent(token)}`),
        )
        ws.binaryType = "arraybuffer"
        wsRef.current = ws

        await new Promise<void>((resolve, reject) => {
          const to = window.setTimeout(() => reject(new Error("انتهت مهلة الاتصال بالخادم")), 8000)
          ws.onopen = () => {
            window.clearTimeout(to)
            resolve()
          }
          ws.onerror = () => {
            window.clearTimeout(to)
            reject(new Error("فشل الاتصال بخادم البث"))
          }
        })
        setWsStatus("online")
        ws.onclose = () => setWsStatus("offline")

        const bitrate = QUALITY[opts.quality].bitrate
        recordingActiveRef.current = true

        // Smaller timeslices deliver media more continuously, which keeps the
        // viewer's buffer fed and avoids the stop/start stutter of 1s bursts.
        const makeRecorder = () => {
          const rec = buildRecorder(media, bitrate)
          rec.ondataavailable = (ev) => {
            if (ev.data.size > 0 && ws.readyState === WebSocket.OPEN) {
              ws.send(ev.data)
            }
          }
          rec.start(300)
          recorderRef.current = rec
          return rec
        }

        // When a late viewer joins, the server asks for a fresh keyframe so the
        // viewer can start decoding immediately instead of freezing on the stale
        // first frame. Restarting the recorder produces a new header + keyframe.
        const forceKeyframe = () => {
          if (!recordingActiveRef.current) return
          const now = Date.now()
          if (now - lastKeyframeRef.current < 1500) return
          lastKeyframeRef.current = now
          const old = recorderRef.current
          if (!old || old.state === "inactive") {
            makeRecorder()
            return
          }
          old.onstop = () => {
            old.onstop = null
            if (recordingActiveRef.current) {
              try {
                makeRecorder()
              } catch {
                /* ignore */
              }
            }
          }
          try {
            old.stop()
          } catch {
            makeRecorder()
          }
        }

        ws.onmessage = (ev) => {
          if (typeof ev.data !== "string") return
          try {
            const msg = JSON.parse(ev.data) as { type?: string }
            if (msg.type === "keyframe") forceKeyframe()
          } catch {
            /* ignore */
          }
        }

        makeRecorder()
        media.getVideoTracks().forEach((t) => {
          t.onended = () => void end()
        })

        setStream(created)
        setElapsed(0)
        setLive(true)
        return true
      } catch (ex) {
        teardown()
        if (created) {
          await api.endLive(created.id).catch(() => {})
        }
        let message: string
        if (ex instanceof DOMException && ex.name === "NotAllowedError") {
          message =
            opts.source === "screen"
              ? "تم إلغاء مشاركة الشاشة أو رُفض الإذن."
              : "تعذّر الوصول إلى الكاميرا/الميكروفون. تأكد من منح الإذن."
        } else if (ex instanceof DOMException && ex.name === "NotFoundError") {
          message = "لم يتم العثور على كاميرا أو ميكروفون."
        } else if (ex instanceof Error) {
          message = ex.message
        } else {
          message = "فشل بدء البث"
        }
        setError(message)
        return false
      } finally {
        setStarting(false)
      }
    },
    [captureMedia, end, teardown],
  )

  const toggleMic = useCallback(() => {
    const tracks = mediaRef.current?.getAudioTracks() ?? []
    setMicOn((prev) => {
      const next = !prev
      tracks.forEach((t) => (t.enabled = next))
      return next
    })
  }, [])

  const toggleCam = useCallback(() => {
    const tracks = mediaRef.current?.getVideoTracks() ?? []
    setCamOn((prev) => {
      const next = !prev
      tracks.forEach((t) => (t.enabled = next))
      return next
    })
  }, [])

  useEffect(() => {
    if (!live) return
    const t = window.setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => window.clearInterval(t)
  }, [live])

  useEffect(() => {
    if (!live || !stream) return
    const t = window.setInterval(() => {
      void api
        .liveStream(stream.id)
        .then((s) => {
          setViewerCount(s.viewer_count)
          if (s.status !== "live") {
            teardown()
            setLive(false)
          }
        })
        .catch(() => {})
    }, 5000)
    return () => window.clearInterval(t)
  }, [live, stream, teardown])

  useEffect(() => () => teardown(), [teardown])

  const value: BroadcastContextValue = {
    stream,
    live,
    starting,
    error,
    viewerCount,
    micOn,
    camOn,
    elapsed,
    source,
    wsStatus,
    mediaStream,
    start,
    end,
    toggleMic,
    toggleCam,
  }

  return <BroadcastContext.Provider value={value}>{children}</BroadcastContext.Provider>
}

export function useBroadcast(): BroadcastContextValue {
  const ctx = useContext(BroadcastContext)
  if (!ctx) throw new Error("useBroadcast must be used within BroadcastProvider")
  return ctx
}

export function formatElapsed(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const pad = (n: number) => String(n).padStart(2, "0")
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}
