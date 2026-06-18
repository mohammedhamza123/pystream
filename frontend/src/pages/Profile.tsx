import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { api, mediaThumbUrl } from "../api/client"
import type { Profile, Short, Video } from "../api/types"
import { UserAvatar } from "../components/UserAvatar"
import { VideoCard } from "../components/VideoCard"
import { useAuth } from "../context/AuthContext"
import { formatCount } from "../lib/format"

export function ProfilePage() {
  const { username } = useParams()
  const { user } = useAuth()
  const [data, setData] = useState<Profile | null>(null)
  const [videos, setVideos] = useState<Video[]>([])
  const [shorts, setShorts] = useState<Short[]>([])
  const [tab, setTab] = useState<"videos" | "shorts">("videos")
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!username) return
    let c = false
    setErr(null)
    api
      .profile(username)
      .then((p) => {
        if (!c) setData(p)
      })
      .catch((e: Error) => {
        if (!c) setErr(e.message)
      })
    return () => {
      c = true
    }
  }, [username])

  useEffect(() => {
    if (!data) return
    let c = false
    const h = data.channel.handle
    api.videos({ channel_handle: h }).then((v) => {
      if (!c) setVideos(v)
    })
    api.shorts({ channel_handle: h, limit: "60" }).then((s) => {
      if (!c) setShorts(s)
    })
    return () => {
      c = true
    }
  }, [data])

  const toggleSub = async () => {
    if (!user || !data) return
    await api.subscribe(data.channel.id)
    const fresh = await api.profile(username!)
    setData(fresh)
  }

  if (!username) {
    return <p className="text-slate-400">مستخدم غير صالح</p>
  }

  if (err || !data) {
    return (
      <p className="text-slate-400">{err ?? "جاري التحميل..."}</p>
    )
  }

  const { channel, user: pu } = data
  const isOwn = user?.id === pu.id

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-950 to-sky-950/30">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_0%,rgba(56,189,248,0.12),transparent_55%)]" />
        <div className="relative p-6 md:p-10 flex flex-col md:flex-row gap-6 md:gap-10 items-start">
          <div className="relative shrink-0">
            <div className="absolute -inset-1 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 opacity-80 blur-md" />
            <UserAvatar name={pu.username} avatarUrl={pu.avatar_url} size="lg" ring />
          </div>
          <div className="flex-1 min-w-0 space-y-3">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                {pu.username}
              </h1>
              <p className="text-slate-400 text-sm mt-0.5">
                القناة: <span className="text-sky-400/90">{channel.name}</span> — @
                {channel.handle}
              </p>
            </div>
            <p className="text-slate-500 text-sm max-w-xl whitespace-pre-wrap leading-relaxed">
              {channel.description || "لا يوجد وصف."}
            </p>
            <div className="flex flex-wrap gap-4 text-sm text-slate-400 pt-1">
              <span>
                <strong className="text-slate-200 tabular-nums">
                  {formatCount(channel.subscriber_count)}
                </strong>{" "}
                مشترك
              </span>
              <span>
                <strong className="text-slate-200 tabular-nums">
                  {channel.video_count}
                </strong>{" "}
                فيديو
              </span>
              <span>
                <strong className="text-slate-200 tabular-nums">
                  {channel.short_count}
                </strong>{" "}
                قصير
              </span>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {user && !isOwn ? (
                <button
                  type="button"
                  onClick={() => void toggleSub()}
                  className={`rounded-full px-5 py-2 text-xs font-semibold transition-colors ${
                    channel.subscribed
                      ? "bg-slate-800 border border-slate-600 text-slate-200"
                      : "bg-white text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  {channel.subscribed ? "مشترك" : "اشتراك"}
                </button>
              ) : null}
              {isOwn ? (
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
                    to={`/c/${channel.handle}`}
                    className="rounded-full border border-slate-600 px-5 py-2 text-xs text-slate-300 hover:bg-slate-900"
                  >
                    عرض صفحة القناة الكلاسيكية
                  </Link>
                </>
              ) : null}
              <Link
                to={`/shorts?channel=${encodeURIComponent(channel.handle)}`}
                className="rounded-full border border-pink-500/40 text-pink-300 px-5 py-2 text-xs font-semibold hover:bg-pink-500/10"
              >
                مقاطع قصيرة في التغذية
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="flex gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-800 w-fit">
          <button
            type="button"
            onClick={() => setTab("videos")}
            className={`rounded-lg px-5 py-2 text-sm font-medium transition-all ${
              tab === "videos"
                ? "bg-slate-800 text-white shadow-sm"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            فيديوهات
          </button>
          <button
            type="button"
            onClick={() => setTab("shorts")}
            className={`rounded-lg px-5 py-2 text-sm font-medium transition-all ${
              tab === "shorts"
                ? "bg-slate-800 text-white shadow-sm"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            قصير
          </button>
        </div>

        <div className="mt-6">
          {tab === "videos" ? (
            videos.length === 0 ? (
              <p className="text-slate-500 text-sm">لا توجد فيديوهات.</p>
            ) : (
              <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
                {videos.map((v) => (
                  <VideoCard key={v.id} v={v} />
                ))}
              </div>
            )
          ) : shorts.length === 0 ? (
            <p className="text-slate-500 text-sm">لا توجد مقاطع قصيرة.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {shorts.map((s) => (
                <Link
                  key={s.id}
                  to={`/shorts?channel=${encodeURIComponent(channel.handle)}&open=${s.id}`}
                  className="group relative aspect-[9/16] rounded-xl overflow-hidden border border-slate-800 bg-slate-900 hover:border-pink-500/40 transition-all"
                >
                  {mediaThumbUrl(s.thumb_file) ? (
                    <img
                      src={mediaThumbUrl(s.thumb_file)!}
                      alt=""
                      className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-b from-pink-900/30 to-slate-900 flex items-center justify-center text-slate-600">
                      <span className="text-2xl opacity-50">▶</span>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/85 to-transparent">
                    <p className="text-[11px] text-white/95 line-clamp-2 leading-snug">
                      {s.caption || "مقطع قصير"}
                    </p>
                    <p className="text-[10px] text-white/50 mt-1 tabular-nums">
                      {formatCount(s.views)} مشاهدة
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
