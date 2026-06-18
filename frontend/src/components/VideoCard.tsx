import { Link } from "react-router-dom"
import type { Video } from "../api/types"
import { mediaThumbUrl } from "../api/client"
import { UserAvatar } from "./UserAvatar"

function formatViews(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")} ألف`
  return String(n)
}

function skillStyle(s: string) {
  switch (s) {
    case "beginner":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
    case "intermediate":
      return "bg-amber-500/15 text-amber-200 border-amber-500/30"
    case "advanced":
      return "bg-rose-500/15 text-rose-200 border-rose-500/30"
    default:
      return "bg-slate-500/15 text-slate-300 border-slate-500/30"
  }
}

function skillLabel(s: string) {
  const m: Record<string, string> = {
    beginner: "مبتدئ",
    intermediate: "متوسط",
    advanced: "متقدم",
    any: "عام",
  }
  return m[s] ?? s
}

export function VideoCard({ v }: { v: Video }) {
  const thumb = mediaThumbUrl(v.thumb_file)
  return (
    <article className="card-hover group rounded-xl border border-slate-800/80 bg-slate-900/40 overflow-hidden hover:border-sky-600/50 hover:shadow-xl hover:shadow-sky-950/30">
      <Link to={`/watch/${v.id}`} className="block">
        <div className="aspect-video bg-slate-900 relative overflow-hidden">
          {thumb ? (
            <img
              src={thumb}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-slate-800 via-slate-900 to-sky-950 flex items-center justify-center text-slate-700 text-4xl">
              <svg className="w-12 h-12 opacity-40" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          )}

          {/* Gradient overlay + play button on hover */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 scale-90 group-hover:scale-100">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sky-600/90 backdrop-blur-sm shadow-xl shadow-sky-900/50">
              <svg className="w-6 h-6 text-white ms-0.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </div>

          {v.duration_hint_sec > 0 && (
            <span className="absolute bottom-2 left-2 text-[11px] px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm text-white font-mono">
              {Math.floor(v.duration_hint_sec / 60)}:
              {String(v.duration_hint_sec % 60).padStart(2, "0")}
            </span>
          )}
          <span
            className={`absolute top-2 right-2 text-[10px] px-2 py-0.5 rounded-full border backdrop-blur-sm ${skillStyle(v.skill_level)}`}
          >
            {skillLabel(v.skill_level)}
          </span>
        </div>
      </Link>

      <div className="p-3 flex gap-3">
        <Link to={`/c/${v.channel_handle}`} className="shrink-0 mt-0.5 press">
          <UserAvatar name={v.channel_name} size="md" />
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            to={`/watch/${v.id}`}
            className="font-medium text-sm line-clamp-2 leading-snug hover:text-sky-300 transition-colors block"
          >
            {v.title}
          </Link>
          <Link
            to={`/c/${v.channel_handle}`}
            className="mt-1 block text-xs text-slate-400 hover:text-sky-400 transition-colors truncate"
          >
            {v.channel_name}
          </Link>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span>{formatViews(v.views)} مشاهدة</span>
            {v.code_language ? (
              <>
                <span>•</span>
                <span className="font-mono text-sky-500/90">{v.code_language}</span>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  )
}
