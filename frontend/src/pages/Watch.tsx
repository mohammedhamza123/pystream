import { useEffect, useRef, useState } from "react"
import { Link, useParams } from "react-router-dom"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { api, mediaVideoUrl } from "../api/client"
import type { Channel, Comment, Video } from "../api/types"
import { useAuth } from "../context/AuthContext"
import { CommentThread } from "../components/CommentThread"
import { UserAvatar } from "../components/UserAvatar"
import { VideoCard } from "../components/VideoCard"

export function WatchPage() {
  const { id } = useParams()
  const vid = Number(id)
  const { user } = useAuth()
  const [video, setVideo] = useState<Video | null>(null)
  const [channelMeta, setChannelMeta] = useState<Channel | null>(null)
  const [side, setSide] = useState<Video[]>([])
  const [comments, setComments] = useState<Comment[]>([])
  const [focus, setFocus] = useState(false)
  const viewed = useRef(false)

  useEffect(() => {
    if (!Number.isFinite(vid)) return
    let cancel = false
    api.video(vid).then((v) => {
      if (!cancel) {
        setVideo(v)
        void api.channelByHandle(v.channel_handle).then((c) => {
          if (!cancel) setChannelMeta(c)
        })
      }
    })
    api.comments(vid).then((c) => {
      if (!cancel) setComments(c)
    })
    api.videos({ limit: "12" }).then((list) => {
      if (!cancel) setSide(list.filter((x) => x.id !== vid).slice(0, 8))
    })
    return () => {
      cancel = true
    }
  }, [vid])

  const onPlay = () => {
    if (viewed.current || !Number.isFinite(vid)) return
    viewed.current = true
    void api.view(vid).then(() => {
      setVideo((v) => (v ? { ...v, views: v.views + 1 } : v))
    })
  }

  const refreshComments = () => {
    if (!Number.isFinite(vid)) return
    void api.comments(vid).then(setComments)
  }

  const sendComment = async (content: string) => {
    if (!user || !Number.isFinite(vid)) return
    await api.addComment(vid, content)
    refreshComments()
  }

  const sendReply = async (parentId: number, content: string) => {
    if (!user || !Number.isFinite(vid)) return
    await api.addComment(vid, content, parentId)
    refreshComments()
  }

  const toggleLike = async (isLike: boolean) => {
    if (!user) return
    const v = await api.like(vid, isLike)
    setVideo(v)
  }

  const toggleSub = async () => {
    if (!user || !video) return
    await api.subscribe(video.channel_id)
    const c = await api.channelByHandle(video.channel_handle)
    setChannelMeta(c)
  }

  if (!Number.isFinite(vid)) {
    return <p className="text-slate-400">رابط غير صالح</p>
  }

  if (!video) {
    return <p className="text-slate-400">جاري التحميل...</p>
  }

  const subscribed = channelMeta?.subscribed

  return (
    <div
      className={`mx-auto max-w-[1600px] grid gap-6 ${focus ? "" : "lg:grid-cols-[1fr_380px]"}`}
    >
      <div>
        <div className="rounded-xl overflow-hidden border border-slate-800 bg-black shadow-2xl">
          <video
            key={video.id}
            src={mediaVideoUrl(video.id)}
            controls
            className="w-full aspect-video max-h-[72vh]"
            onPlay={onPlay}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold leading-snug">{video.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <span>{video.views} مشاهدة</span>
              {video.code_language ? (
                <span className="font-mono text-sky-400">#{video.code_language}</span>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFocus((f) => !f)}
              className={`rounded-full px-4 py-2 text-xs border ${
                focus
                  ? "bg-sky-600 border-sky-500 text-white"
                  : "border-slate-700 hover:bg-slate-900"
              }`}
            >
              {focus ? "وضع تركيز: مفعّل" : "وضع تركيز"}
            </button>
            <button
              type="button"
              disabled={!user}
              onClick={() => void toggleLike(true)}
              className={`rounded-full px-4 py-2 text-xs border ${
                video.user_like === true
                  ? "bg-emerald-600 border-emerald-500"
                  : "border-slate-700 hover:bg-slate-900"
              }`}
            >
              إعجاب ({video.likes_count})
            </button>
            <button
              type="button"
              disabled={!user}
              onClick={() => void toggleLike(false)}
              className={`rounded-full px-4 py-2 text-xs border ${
                video.user_like === false
                  ? "bg-rose-600 border-rose-500"
                  : "border-slate-700 hover:bg-slate-900"
              }`}
            >
              عدم إعجاب ({video.dislikes_count})
            </button>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={`/c/${video.channel_handle}`}
              className="flex items-center gap-2.5 font-medium hover:text-sky-400"
            >
              <UserAvatar
                name={channelMeta?.owner_username || video.channel_name}
                avatarUrl={channelMeta?.owner_avatar}
                size="sm"
              />
              <span>{video.channel_name}</span>
            </Link>
            {user ? (
              <button
                type="button"
                onClick={() => void toggleSub()}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                  subscribed
                    ? "bg-slate-800 border border-slate-600 text-slate-200"
                    : "bg-slate-100 text-slate-900 hover:bg-white"
                }`}
              >
                {subscribed ? "مشترك" : "اشتراك"}
              </button>
            ) : null}
            {channelMeta ? (
              <span className="text-xs text-slate-500">
                {channelMeta.subscriber_count} مشترك
              </span>
            ) : null}
          </div>
          <div className="prose-stream mt-4 text-sm text-slate-300 leading-relaxed">
            {video.description ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{video.description}</ReactMarkdown>
            ) : (
              <p className="text-slate-500">لا يوجد وصف.</p>
            )}
          </div>
        </div>

        <div className="mt-8">
          <CommentThread
            comments={comments}
            user={user}
            onAdd={sendComment}
            onReply={sendReply}
          />
        </div>
      </div>

      {!focus && (
        <aside className="space-y-3">
          <h3 className="text-sm font-medium text-slate-400">ذات صلة</h3>
          {side.map((v) => (
            <VideoCard key={v.id} v={v} />
          ))}
        </aside>
      )}
    </div>
  )
}
