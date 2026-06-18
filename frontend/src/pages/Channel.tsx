import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { api } from "../api/client"
import type { Channel, Video } from "../api/types"
import { UserAvatar } from "../components/UserAvatar"
import { VideoCard } from "../components/VideoCard"
import { useAuth } from "../context/AuthContext"
import { formatCount } from "../lib/format"

export function ChannelPage() {
  const { handle } = useParams()
  const { user } = useAuth()
  const [ch, setCh] = useState<Channel | null>(null)
  const [videos, setVideos] = useState<Video[]>([])
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!handle) return
    let cancel = false
    setErr(null)
    api
      .channelByHandle(handle)
      .then((c) => {
        if (!cancel) setCh(c)
      })
      .catch((e: Error) => {
        if (!cancel) setErr(e.message)
      })
    api
      .videos({ channel_handle: handle })
      .then((v) => {
        if (!cancel) setVideos(v)
      })
      .catch(() => {})
    return () => {
      cancel = true
    }
  }, [handle])

  const toggleSub = async () => {
    if (!user || !ch) return
    await api.subscribe(ch.id)
    const fresh = await api.channelByHandle(ch.handle)
    setCh(fresh)
  }

  if (!handle) {
    return <p className="text-slate-400">قناة غير موجودة</p>
  }

  if (err || !ch) {
    return (
      <p className="text-slate-400">{err ?? "جاري التحميل..."}</p>
    )
  }

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-l from-slate-900 to-sky-950/40">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_0%,rgba(56,189,248,0.1),transparent_55%)]" />
        <div className="relative p-6 md:p-10 flex flex-col md:flex-row gap-6 md:gap-10 items-start">
          <div className="relative shrink-0">
            <div className="absolute -inset-1 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 opacity-70 blur-md" />
            <UserAvatar
              name={ch.owner_username || ch.name}
              avatarUrl={ch.owner_avatar}
              size="lg"
              ring
            />
          </div>
          <div className="flex-1 min-w-0 space-y-3">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{ch.name}</h1>
              <p className="text-slate-400 text-sm mt-0.5">
                @{ch.handle}
                {ch.owner_username ? (
                  <>
                    {" "}
                    —{" "}
                    <Link
                      to={`/u/${encodeURIComponent(ch.owner_username)}`}
                      className="text-sky-400 hover:underline"
                    >
                      {ch.owner_username}
                    </Link>
                  </>
                ) : null}
              </p>
            </div>
            <p className="text-slate-500 text-sm max-w-2xl whitespace-pre-wrap leading-relaxed">
              {ch.description || "لا يوجد وصف للقناة."}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500 pt-1">
              <span>
                <strong className="text-slate-200 tabular-nums">
                  {formatCount(ch.subscriber_count)}
                </strong>{" "}
                مشترك
              </span>
              <span>•</span>
              <span>
                <strong className="text-slate-200 tabular-nums">{ch.video_count}</strong> فيديو
              </span>
              <span>•</span>
              <span>
                <strong className="text-slate-200 tabular-nums">{ch.short_count ?? 0}</strong> قصير
              </span>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {user && user.id !== ch.user_id ? (
                <button
                  type="button"
                  onClick={() => void toggleSub()}
                  className={`rounded-full px-5 py-2 text-xs font-semibold transition-colors ${
                    ch.subscribed
                      ? "bg-slate-800 border border-slate-600 text-slate-200"
                      : "bg-white text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  {ch.subscribed ? "مشترك" : "اشتراك"}
                </button>
              ) : null}
              {user && user.id === ch.user_id ? (
                <>
                  <Link
                    to="/upload"
                    className="rounded-full bg-sky-600 hover:bg-sky-500 px-5 py-2 text-xs font-semibold text-white"
                  >
                    رفع فيديو
                  </Link>
                  <Link
                    to="/shorts/upload"
                    className="rounded-full bg-pink-600 hover:bg-pink-500 px-5 py-2 text-xs font-semibold text-white"
                  >
                    رفع قصير
                  </Link>
                  <Link
                    to={`/u/${encodeURIComponent(ch.owner_username || user.username)}`}
                    className="rounded-full border border-slate-600 px-5 py-2 text-xs text-slate-300 hover:bg-slate-900"
                  >
                    ملفي الشخصي
                  </Link>
                </>
              ) : null}
              <Link
                to={`/shorts?channel=${encodeURIComponent(ch.handle)}`}
                className="rounded-full border border-pink-500/40 text-pink-300 px-5 py-2 text-xs font-semibold hover:bg-pink-500/10"
              >
                مقاطع قصيرة
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h2 className="font-semibold mb-4">فيديوهات القناة</h2>
        {videos.length === 0 ? (
          <p className="text-slate-500 text-sm">لا توجد فيديوهات.</p>
        ) : (
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
            {videos.map((v) => (
              <VideoCard key={v.id} v={v} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
