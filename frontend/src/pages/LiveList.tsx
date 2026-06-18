import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { api, mediaAvatarUrl } from "../api/client"
import type { LiveStream } from "../api/types"
import { useAuth } from "../context/AuthContext"
import { formatCount } from "../lib/format"

export function LiveListPage() {
  const { user } = useAuth()
  const [streams, setStreams] = useState<LiveStream[]>([])
  const [loading, setLoading] = useState(true)
  const [stopping, setStopping] = useState<number | null>(null)

  const load = () => {
    void api.liveStreams("live").then(setStreams).finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    const t = window.setInterval(load, 8000)
    return () => window.clearInterval(t)
  }, [])

  const stopStream = async (e: React.MouseEvent, id: number) => {
    e.preventDefault()
    e.stopPropagation()
    if (!window.confirm("هل تريد إيقاف هذا البث المباشر؟")) return
    setStopping(id)
    try {
      await api.endLive(id)
      setStreams((prev) => prev.filter((s) => s.id !== id))
    } catch {
      load()
    } finally {
      setStopping(null)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500" />
            </span>
            البث المباشر
          </h1>
          <p className="text-sm text-slate-500 mt-1">شاهد البثوث النشطة الآن على PyStream</p>
        </div>
        {user ? (
          <Link
            to="/live/broadcast"
            className="rounded-xl bg-gradient-to-l from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 px-5 py-2.5 text-sm font-semibold shadow-lg shadow-rose-900/30"
          >
            ابدأ بثاً مباشراً
          </Link>
        ) : (
          <Link to="/login" className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm hover:bg-slate-900">
            سجّل الدخول للبث
          </Link>
        )}
      </div>

      {loading ? (
        <p className="text-slate-400">جاري التحميل...</p>
      ) : streams.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-12 text-center">
          <div className="h-16 w-16 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold">لا يوجد بث مباشر الآن</h2>
          <p className="text-sm text-slate-500 mt-2">كن أول من يبدأ بثاً مباشراً!</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {streams.map((s) => (
            <Link
              key={s.id}
              to={`/live/${s.id}`}
              className="group rounded-2xl border border-slate-800 bg-slate-900/50 overflow-hidden hover:border-rose-500/40 transition-all hover:shadow-lg hover:shadow-rose-900/20"
            >
              <div className="aspect-video bg-gradient-to-br from-slate-900 via-rose-950/30 to-slate-900 relative flex items-center justify-center">
                <span className="absolute top-3 start-3 flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide">
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  مباشر
                </span>
                <span className="absolute bottom-3 end-3 text-xs text-slate-400 bg-black/50 rounded-full px-2 py-1">
                  {formatCount(s.viewer_count)} مشاهد
                </span>
                {user && s.owner_username === user.username ? (
                  <button
                    type="button"
                    onClick={(e) => void stopStream(e, s.id)}
                    disabled={stopping === s.id}
                    className="absolute top-3 end-3 z-10 flex items-center gap-1.5 rounded-full bg-slate-950/80 hover:bg-rose-600 border border-slate-700 hover:border-rose-500 px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-60"
                  >
                    <span className="h-2 w-2 rounded-sm bg-rose-400" />
                    {stopping === s.id ? "جاري الإيقاف..." : "إيقاف البث"}
                  </button>
                ) : null}
                <svg className="w-14 h-14 text-rose-400/40 group-hover:text-rose-400/60 transition-colors" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
              <div className="p-4">
                <h3 className="font-semibold group-hover:text-rose-300 transition-colors line-clamp-2">
                  {s.title}
                </h3>
                <div className="flex items-center gap-2 mt-2">
                  {mediaAvatarUrl(s.owner_avatar) ? (
                    <img src={mediaAvatarUrl(s.owner_avatar)!} alt="" className="h-7 w-7 rounded-full object-cover" />
                  ) : (
                    <span className="h-7 w-7 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-xs font-bold">
                      {s.owner_username.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="text-sm text-slate-400">{s.channel_name}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
