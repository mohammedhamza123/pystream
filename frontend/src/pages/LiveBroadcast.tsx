import { useEffect, useRef, useState } from "react"
import { Link, Navigate } from "react-router-dom"
import {
  formatElapsed,
  QUALITY,
  useBroadcast,
  type QualityKey,
  type SourceKey,
} from "../context/BroadcastContext"
import { useAuth } from "../context/AuthContext"

export function LiveBroadcastPage() {
  const { user, ready } = useAuth()
  const bc = useBroadcast()
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [quality, setQuality] = useState<QualityKey>("720p")
  const [source, setSource] = useState<SourceKey>("camera")
  const [ended, setEnded] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

  // Attach the persistent broadcast stream to this page's preview element.
  useEffect(() => {
    const v = videoRef.current
    if (v && bc.mediaStream) {
      v.srcObject = bc.mediaStream
      void v.play().catch(() => {})
    }
  }, [bc.mediaStream, bc.live])

  const startBroadcast = async () => {
    setEnded(false)
    await bc.start({ title, description, quality, source })
  }

  const endBroadcast = async () => {
    await bc.end()
    setEnded(true)
  }

  const watchUrl = bc.stream ? `${window.location.origin}/live/${bc.stream.id}` : ""

  if (!ready) return <p className="text-slate-400">جاري التحميل...</p>
  if (!user) return <Navigate to="/login" replace />

  const showSetup = !bc.live && !ended

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">استوديو البث المباشر</h1>
        <p className="text-sm text-slate-500 mt-1">ابث مباشراً لجميع مستخدمي PyStream</p>
      </div>

      {bc.error ? (
        <div className="text-sm text-rose-300 bg-rose-950/50 border border-rose-900/60 rounded-xl px-4 py-3">
          {bc.error}
        </div>
      ) : null}

      {showSetup ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 space-y-5">
          <div>
            <label className="text-sm text-slate-400">عنوان البث</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: شرح Python مباشر"
              className="mt-1 w-full rounded-xl bg-slate-950 border border-slate-700 px-4 py-3 text-sm"
            />
          </div>
          <div>
            <label className="text-sm text-slate-400">الوصف (اختياري)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-xl bg-slate-950 border border-slate-700 px-4 py-3 text-sm resize-none"
            />
          </div>

          <div>
            <label className="text-sm text-slate-400">مصدر البث</label>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {([
                { key: "camera", label: "الكاميرا" },
                { key: "screen", label: "مشاركة الشاشة" },
              ] as const).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSource(opt.key)}
                  className={`rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                    source === opt.key
                      ? "border-rose-500 bg-rose-500/10 text-rose-200"
                      : "border-slate-700 bg-slate-950 hover:border-slate-600"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm text-slate-400">جودة البث</label>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {(Object.keys(QUALITY) as QualityKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setQuality(key)}
                  className={`rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                    quality === key
                      ? "border-rose-500 bg-rose-500/10 text-rose-200"
                      : "border-slate-700 bg-slate-950 hover:border-slate-600"
                  }`}
                >
                  {QUALITY[key].label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={bc.starting}
            onClick={() => void startBroadcast()}
            className="w-full rounded-xl bg-gradient-to-l from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 py-3.5 text-sm font-semibold shadow-lg shadow-rose-900/30 disabled:opacity-60"
          >
            {bc.starting ? "جاري بدء البث..." : "بدء البث المباشر"}
          </button>
        </div>
      ) : null}

      {bc.live && bc.stream ? (
        <div className="space-y-4">
          <div className="rounded-2xl overflow-hidden border border-rose-500/30 bg-black relative">
            <video
              ref={videoRef}
              muted
              autoPlay
              playsInline
              className={`w-full aspect-video max-h-[50vh] object-cover ${bc.source === "camera" ? "mirror" : ""}`}
            />
            {!bc.camOn ? (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-slate-400 text-sm">
                الكاميرا متوقفة
              </div>
            ) : null}
            <span className="absolute top-4 start-4 flex items-center gap-2 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-bold">
              <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
              بث مباشر · {bc.viewerCount} مشاهد
            </span>
            <span className="absolute top-4 end-4 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium">
              {formatElapsed(bc.elapsed)} · {bc.stream.quality}
            </span>
            {bc.wsStatus !== "online" ? (
              <span className="absolute bottom-4 start-4 rounded-full bg-amber-600/90 px-3 py-1 text-xs font-medium">
                {bc.wsStatus === "connecting" ? "جاري الاتصال..." : "انقطع الاتصال بالخادم"}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={bc.toggleMic}
              className={`rounded-xl border px-5 py-2.5 text-sm font-medium ${
                bc.micOn
                  ? "border-slate-600 bg-slate-800 hover:bg-slate-700"
                  : "border-rose-700 bg-rose-950/60 text-rose-300"
              }`}
            >
              {bc.micOn ? "كتم المايك" : "تشغيل المايك"}
            </button>
            {bc.source === "camera" ? (
              <button
                type="button"
                onClick={bc.toggleCam}
                className={`rounded-xl border px-5 py-2.5 text-sm font-medium ${
                  bc.camOn
                    ? "border-slate-600 bg-slate-800 hover:bg-slate-700"
                    : "border-rose-700 bg-rose-950/60 text-rose-300"
                }`}
              >
                {bc.camOn ? "إيقاف الكاميرا" : "تشغيل الكاميرا"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void endBroadcast()}
              className="rounded-xl bg-rose-600 hover:bg-rose-500 px-5 py-2.5 text-sm font-semibold"
            >
              إنهاء البث
            </button>
            <Link
              to={`/live/${bc.stream.id}`}
              target="_blank"
              className="rounded-xl border border-sky-700 text-sky-400 hover:bg-sky-950/50 px-5 py-2.5 text-sm font-medium"
            >
              معاينة صفحة المشاهدة
            </Link>
          </div>

          <p className="text-xs text-slate-500">
            يمكنك التنقّل في الموقع وفتح صفحة المشاهدة دون توقف البث — ستظهر معاينة عائمة في الأسفل.
          </p>

          <div className="rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3 text-sm">
            <p className="text-slate-400 mb-1">شارك رابط البث:</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate text-slate-300 bg-slate-950 rounded-lg px-3 py-2">
                {watchUrl}
              </code>
              <button
                type="button"
                onClick={() => void navigator.clipboard?.writeText(watchUrl)}
                className="rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-2 text-xs"
              >
                نسخ
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {ended && !bc.live ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-8 text-center space-y-4">
          <h2 className="text-lg font-semibold">انتهى البث بنجاح</h2>
          <p className="text-sm text-slate-500">شكراً لمشاركتك المحتوى المباشر</p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setEnded(false)
                setTitle("")
                setDescription("")
              }}
              className="rounded-xl bg-sky-600 hover:bg-sky-500 px-5 py-2.5 text-sm font-medium"
            >
              بث جديد
            </button>
            <Link to="/dashboard" className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm hover:bg-slate-900">
              لوحة التحكم
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  )
}
