import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { IconComment, IconHeart, IconThumbDown, IconVolume } from "../components/shorts/ShortIcons"
import { api, mediaShortUrl, mediaThumbUrl } from "../api/client"
import type { Short, ShortComment } from "../api/types"
import { useAuth } from "../context/AuthContext"
import { CommentThread } from "../components/CommentThread"
import { formatCount } from "../lib/format"

function profilePath(s: Short) {
  if (s.channel_owner_username)
    return `/u/${encodeURIComponent(s.channel_owner_username)}`
  return `/c/${encodeURIComponent(s.channel_handle)}`
}

export function ShortsFeed() {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const channelOnly = params.get("channel") || undefined
  const openParam = params.get("open")

  const [items, setItems] = useState<Short[]>([])
  const [activeId, setActiveId] = useState<number | null>(null)
  const [commentFor, setCommentFor] = useState<number | null>(null)
  const [comments, setComments] = useState<ShortComment[]>([])
  const [muted, setMuted] = useState(true)
  const [progressPct, setProgressPct] = useState(0)
  const [heartBurst, setHeartBurst] = useState<number | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const viewed = useRef(new Set<number>())
  const lastTapRef = useRef<{ at: number; id: number }>({ at: 0, id: 0 })

  const patchShort = useCallback((id: number, u: Partial<Short>) => {
    setItems((prev) => prev.map((s) => (s.id === id ? { ...s, ...u } : s)))
  }, [])

  useEffect(() => {
    let cancel = false
    api
      .shorts({
        channel_handle: channelOnly,
        limit: "48",
      })
      .then((list) => {
        if (!cancel) {
          setItems(list)
          if (list[0]) setActiveId(list[0].id)
        }
      })
    return () => {
      cancel = true
    }
  }, [channelOnly])

  useEffect(() => {
    const id = openParam ? Number(openParam) : NaN
    if (!Number.isFinite(id) || items.length === 0) return
    const root = containerRef.current
    const el = root?.querySelector(`[data-short-slide][data-sid="${id}"]`)
    el?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [openParam, items])

  useEffect(() => {
    const root = containerRef.current
    if (!root || items.length === 0) return
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting && e.intersectionRatio >= 0.52)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]) {
          const id = Number((visible[0].target as HTMLElement).dataset.sid)
          if (!Number.isNaN(id)) setActiveId(id)
        }
      },
      { root, threshold: [0.45, 0.52, 0.6, 0.75, 1] },
    )
    root.querySelectorAll("[data-short-slide]").forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [items])

  useEffect(() => {
    const root = containerRef.current
    if (!root) return
    root.querySelectorAll("video.short-player").forEach((node) => {
      const v = node as HTMLVideoElement
      v.muted = muted
      const id = Number(v.dataset.sid)
      if (id === activeId) {
        void v.play().catch(() => {})
      } else {
        v.pause()
      }
    })
  }, [activeId, muted, items.length])

  useEffect(() => {
    if (!activeId) {
      setProgressPct(0)
      return
    }
    const v = containerRef.current?.querySelector(
      `video.short-player[data-sid="${activeId}"]`,
    ) as HTMLVideoElement | null
    if (!v) return
    const onTime = () => {
      if (!v.duration || Number.isNaN(v.duration)) {
        setProgressPct(0)
        return
      }
      setProgressPct((v.currentTime / v.duration) * 100)
    }
    v.addEventListener("timeupdate", onTime)
    return () => v.removeEventListener("timeupdate", onTime)
  }, [activeId, items.length])

  useEffect(() => {
    if (!activeId) return
    if (viewed.current.has(activeId)) return
    viewed.current.add(activeId)
    void api.shortView(activeId).then((r) => {
      patchShort(activeId, { views: r.views })
    })
  }, [activeId, patchShort])

  useEffect(() => {
    if (!commentFor) return
    void api.shortComments(commentFor).then(setComments)
  }, [commentFor])

  const onLike = async (id: number, isLike: boolean) => {
    if (!user) return
    const s = await api.shortLike(id, isLike)
    patchShort(id, s)
  }

  const refreshComments = () => {
    if (!commentFor) return
    void api.shortComments(commentFor).then(setComments)
  }

  const sendComment = async (content: string) => {
    if (!user || !commentFor) return
    await api.addShortComment(commentFor, content)
    refreshComments()
  }

  const sendReply = async (parentId: number, content: string) => {
    if (!user || !commentFor) return
    await api.addShortComment(commentFor, content, parentId)
    refreshComments()
  }

  const handleVideoTap = (id: number) => () => {
    const now = Date.now()
    const { at, id: lastId } = lastTapRef.current
    if (lastId === id && now - at < 340) {
      void onLike(id, true)
      setHeartBurst(id)
      window.setTimeout(() => setHeartBurst((h) => (h === id ? null : h)), 600)
      lastTapRef.current = { at: 0, id: -1 }
    } else {
      lastTapRef.current = { at: now, id }
    }
  }

  if (items.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-6 text-center px-8 bg-gradient-to-b from-neutral-950 via-black to-neutral-950">
        <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-pink-500 to-violet-600 opacity-90 shadow-lg shadow-pink-900/30" />
        <div>
          <h2 className="text-lg font-semibold text-white">ابدأ عالم «قصير»</h2>
          <p className="text-sm text-white/50 mt-2 max-w-xs mx-auto leading-relaxed">
            تغذية عمودية منفصلة عن فيديوهات الموقع الطويلة. ارفع مقاطعاً عمودية
            وشاركها من هنا.
          </p>
        </div>
        <Link
          to="/shorts/upload"
          className="rounded-full bg-gradient-to-l from-pink-600 to-rose-500 px-8 py-3 text-sm font-semibold shadow-xl shadow-pink-900/40"
        >
          رفع مقطع
        </Link>
        <Link to="/" className="text-xs text-white/35 hover:text-white/55 underline underline-offset-4">
          العودة للرئيسية
        </Link>
      </div>
    )
  }

  return (
    <div className="relative h-full bg-neutral-950">
      <div
        ref={containerRef}
        className="h-full overflow-y-scroll snap-y snap-mandatory scroll-smooth overscroll-y-contain
          scrollbar-none [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((s) => {
          const isActive = s.id === activeId
          const proPath = profilePath(s)
          return (
            <section
              key={s.id}
              data-short-slide
              data-sid={s.id}
              className="h-[100dvh] snap-start snap-always shrink-0 flex items-stretch justify-center md:py-2 md:px-3"
            >
              <div
                className="relative w-full max-w-[430px] md:max-h-[min(100dvh-16px,820px)] md:h-[min(100dvh-16px,820px)] md:rounded-[20px] md:overflow-hidden md:shadow-[0_0_0_1px_rgba(255,255,255,0.08),0_25px_80px_-20px_rgba(0,0,0,0.85)] bg-black"
              >
                <video
                  className="short-player absolute inset-0 h-full w-full object-cover"
                  data-sid={s.id}
                  src={mediaShortUrl(s.id)}
                  loop
                  playsInline
                  muted={muted}
                  onClick={handleVideoTap(s.id)}
                />

                {heartBurst === s.id ? (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20 animate-ping">
                    <IconHeart filled />
                  </div>
                ) : null}

                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.35)_100%)] pointer-events-none" />
                <div className="absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-black via-black/55 to-transparent pointer-events-none" />
                <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/50 to-transparent pointer-events-none" />

                {isActive ? (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/15 z-20">
                    <div
                      className="h-full bg-gradient-to-l from-pink-500 to-rose-400 transition-[width] duration-150 ease-linear"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="absolute top-14 start-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md border border-white/10 shadow-lg"
                  aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
                >
                  <IconVolume muted={muted} />
                </button>

                <p className="absolute top-14 left-1/2 -translate-x-1/2 z-10 text-[10px] tracking-wide text-white/35 uppercase pointer-events-none hidden sm:block">
                  اضغط مرتين للإعجاب
                </p>

                <div className="absolute end-2.5 bottom-24 z-20 flex flex-col items-center gap-5">
                  <button
                    type="button"
                    onClick={() => void onLike(s.id, true)}
                    disabled={!user}
                    className="group flex flex-col items-center gap-1 disabled:opacity-35"
                  >
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-full border border-white/10 backdrop-blur-xl transition-all
                        ${s.user_like === true ? "bg-pink-600/90 text-white scale-105" : "bg-white/10 text-white group-hover:bg-white/15"}`}
                    >
                      <IconHeart filled={s.user_like === true} />
                    </span>
                    <span className="text-[11px] font-medium text-white tabular-nums">
                      {formatCount(s.likes_count)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void onLike(s.id, false)}
                    disabled={!user}
                    className="group flex flex-col items-center gap-1 disabled:opacity-35"
                  >
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-full border border-white/10 backdrop-blur-xl transition-all
                        ${s.user_like === false ? "bg-white/25 text-white" : "bg-white/10 text-white/90 group-hover:bg-white/15"}`}
                    >
                      <IconThumbDown active={s.user_like === false} />
                    </span>
                    <span className="text-[11px] font-medium text-white/75 tabular-nums">
                      {formatCount(s.dislikes_count)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setCommentFor((c) => (c === s.id ? null : s.id))
                    }
                    className="group flex flex-col items-center gap-1"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/10 backdrop-blur-xl text-white group-hover:bg-white/15">
                      <IconComment />
                    </span>
                    <span className="text-[11px] text-white/75">تعليق</span>
                  </button>

                  <Link
                    to={proPath}
                    className="flex flex-col items-center gap-1.5"
                  >
                    <span className="relative">
                      <span className="absolute -inset-0.5 rounded-full bg-gradient-to-br from-pink-400 to-violet-500 opacity-90 blur-[2px]" />
                      <span className="relative flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/90 bg-neutral-900 text-sm font-bold text-white overflow-hidden">
                        {mediaThumbUrl(s.thumb_file) ? (
                          <img
                            src={mediaThumbUrl(s.thumb_file)!}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span>{s.channel_name.slice(0, 1).toUpperCase()}</span>
                        )}
                      </span>
                    </span>
                    <span className="text-[9px] font-semibold text-white/90">
                      ملف
                    </span>
                  </Link>
                </div>

                <div className="absolute start-3 end-20 bottom-7 z-10 text-start space-y-2.5">
                  <Link
                    to={proPath}
                    className="inline-flex items-center gap-2 font-bold text-white hover:text-pink-200 transition-colors"
                  >
                    <span className="text-base">@{s.channel_handle}</span>
                  </Link>
                  {s.caption ? (
                    <p className="text-sm text-white/92 leading-relaxed line-clamp-5 drop-shadow-md">
                      {s.caption}
                    </p>
                  ) : null}
                  <p className="text-xs text-white/45 tabular-nums">
                    {formatCount(s.views)} مشاهدة
                  </p>
                </div>
              </div>
            </section>
          )
        })}
      </div>

      {commentFor !== null ? (
        <div className="absolute inset-0 z-40 flex flex-col justify-end bg-black/60 backdrop-blur-[2px]">
          <div className="bg-[#121214] rounded-t-[22px] border-t border-white/[0.08] max-h-[52vh] flex flex-col shadow-[0_-20px_60px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/[0.06]">
              <span className="text-sm font-semibold text-white">التعليقات</span>
              <button
                type="button"
                className="text-sm text-white/50 hover:text-white px-2"
                onClick={() => setCommentFor(null)}
              >
                إغلاق
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {comments.length === 0 ? (
                <p className="text-center text-sm text-white/35 py-8">لا تعليقات بعد</p>
              ) : null}
              <CommentThread
                comments={comments}
                user={user}
                onAdd={sendComment}
                onReply={sendReply}
                variant="shorts"
                hideTitle
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
