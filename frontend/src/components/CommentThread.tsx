import { useState } from "react"
import { Link } from "react-router-dom"
import { mediaAvatarUrl } from "../api/client"
import type { Comment, ShortComment } from "../api/types"

type CommentBase = Comment | ShortComment

type Props = {
  comments: CommentBase[]
  user: { id: number; username: string } | null
  onAdd: (content: string) => Promise<void>
  onReply: (parentId: number, content: string) => Promise<void>
  variant?: "default" | "shorts"
  hideTitle?: boolean
}


function Avatar({ url, name, size = "sm" }: { url: string | null; name: string; size?: "sm" | "xs" }) {
  const sz = size === "xs" ? "h-6 w-6 text-[10px]" : "h-8 w-8 text-xs"
  const src = mediaAvatarUrl(url)
  if (src) {
    return <img src={src} alt="" className={`${sz} rounded-full object-cover shrink-0`} />
  }
  return (
    <span className={`${sz} rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center font-bold shrink-0`}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  )
}

function CommentNode({
  c,
  depth,
  user,
  onReply,
  variant,
}: {
  c: CommentBase
  depth: number
  user: Props["user"]
  onReply: Props["onReply"]
  variant: "default" | "shorts"
}) {
  const [replyOpen, setReplyOpen] = useState(false)
  const [replyBody, setReplyBody] = useState("")
  const [sending, setSending] = useState(false)
  const isShorts = variant === "shorts"

  const submitReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!replyBody.trim()) return
    setSending(true)
    try {
      await onReply(c.id, replyBody.trim())
      setReplyBody("")
      setReplyOpen(false)
    } finally {
      setSending(false)
    }
  }

  return (
    <li className={depth > 0 ? "ms-6 mt-3" : ""}>
      <div className={`flex gap-2.5 ${isShorts ? "" : "border-b border-slate-800/80 pb-3"}`}>
        <Avatar url={c.avatar_url} name={c.username} size={depth > 0 ? "xs" : "sm"} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className={`font-medium ${isShorts ? "text-pink-300/95" : "text-slate-200"}`}>
              {c.username}
            </span>
            <span className={`text-xs ${isShorts ? "text-white/30" : "text-slate-600"}`}>
              {new Date(c.created_at).toLocaleString()}
            </span>
          </div>
          <p className={`mt-1 text-sm whitespace-pre-wrap leading-relaxed ${isShorts ? "text-white/80" : "text-slate-400"}`}>
            {c.content}
          </p>
          {user ? (
            <button
              type="button"
              onClick={() => setReplyOpen((v) => !v)}
              className={`mt-1.5 text-xs font-medium ${isShorts ? "text-white/45 hover:text-pink-300" : "text-slate-500 hover:text-sky-400"}`}
            >
              رد
            </button>
          ) : null}
          {replyOpen ? (
            <form onSubmit={submitReply} className="mt-2 flex gap-2">
              <input
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="اكتب رداً..."
                className={`flex-1 rounded-lg px-3 py-1.5 text-xs ${
                  isShorts
                    ? "bg-white/[0.07] border border-white/10 text-white placeholder:text-white/30"
                    : "bg-slate-900 border border-slate-700 text-slate-100"
                }`}
              />
              <button
                type="submit"
                disabled={sending}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  isShorts ? "bg-pink-600 hover:bg-pink-500" : "bg-sky-600 hover:bg-sky-500"
                }`}
              >
                إرسال
              </button>
            </form>
          ) : null}
        </div>
      </div>
      {c.replies?.length ? (
        <ul className="space-y-0">
          {c.replies.map((r) => (
            <CommentNode key={r.id} c={r} depth={depth + 1} user={user} onReply={onReply} variant={variant} />
          ))}
        </ul>
      ) : null}
    </li>
  )
}

export function CommentThread({ comments, user, onAdd, onReply, variant = "default", hideTitle }: Props) {
  const [body, setBody] = useState("")
  const [sending, setSending] = useState(false)
  const isShorts = variant === "shorts"

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!body.trim()) return
    setSending(true)
    try {
      await onAdd(body.trim())
      setBody("")
    } finally {
      setSending(false)
    }
  }
console.log("");
  const total = comments.reduce((n, c) => n + 1 + (c.replies?.length ?? 0), 0)

  return (
    <section>
      {!hideTitle ? (
        <h2 className={`font-semibold mb-3 ${isShorts ? "text-white text-sm" : ""}`}>
          التعليقات ({total})
        </h2>
      ) : null}
      {user ? (
        <form onSubmit={submit} className="mb-6 flex gap-2">
          <input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="أضف تعليقاً..."
            className={`flex-1 rounded-lg px-3 py-2 text-sm ${
              isShorts
                ? "bg-white/[0.07] border border-white/10 text-white placeholder:text-white/30"
                : "bg-slate-900 border border-slate-700"
            }`}
          />
          <button
            type="submit"
            disabled={sending}
            className={`rounded-lg px-4 text-sm font-medium ${
              isShorts ? "bg-pink-600 hover:bg-pink-500" : "bg-sky-600 hover:bg-sky-500"
            }`}
          >
            إرسال
          </button>
        </form>
      ) : (
        <p className={`text-sm mb-4 ${isShorts ? "text-white/50" : "text-slate-500"}`}>
          <Link to="/login" className={isShorts ? "text-pink-400" : "text-sky-400"}>
            سجّل الدخول
          </Link>{" "}
          للتعليق والرد.
        </p>
      )}
      <ul className="space-y-4">
        {comments.map((c) => (
          <CommentNode key={c.id} c={c} depth={0} user={user} onReply={onReply} variant={variant} />
        ))}
      </ul>
    </section>
  )
}
