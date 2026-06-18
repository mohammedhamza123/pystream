import { useEffect, useRef } from "react"
import { Link, useLocation } from "react-router-dom"
import { formatElapsed, useBroadcast } from "../context/BroadcastContext"

export function BroadcastDock() {
  const bc = useBroadcast()
  const location = useLocation()
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const v = videoRef.current
    if (v && bc.mediaStream) {
      v.srcObject = bc.mediaStream
      void v.play().catch(() => {})
    }
  }, [bc.mediaStream, bc.live])

  if (!bc.live || !bc.stream) return null
  if (location.pathname === "/live/broadcast") return null

  return (
    <div className="fixed bottom-4 end-4 z-50 w-64 rounded-2xl border border-rose-500/40 bg-slate-950/95 backdrop-blur shadow-2xl overflow-hidden">
      <div className="relative">
        <video
          ref={videoRef}
          muted
          autoPlay
          playsInline
          className={`w-full aspect-video object-cover bg-black ${bc.source === "camera" ? "mirror" : ""}`}
        />
        <span className="absolute top-2 start-2 flex items-center gap-1.5 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold">
          <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
          مباشر · {bc.viewerCount}
        </span>
        <span className="absolute top-2 end-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium">
          {formatElapsed(bc.elapsed)}
        </span>
      </div>
      <div className="flex items-center gap-2 p-2">
        <Link
          to="/live/broadcast"
          className="flex-1 text-center rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-1.5 text-xs font-medium"
        >
          الاستوديو
        </Link>
        <button
          type="button"
          onClick={() => void bc.end()}
          className="rounded-lg bg-rose-600 hover:bg-rose-500 px-3 py-1.5 text-xs font-semibold"
        >
          إنهاء
        </button>
      </div>
    </div>
  )
}
