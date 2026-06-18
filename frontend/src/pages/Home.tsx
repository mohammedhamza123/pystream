import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { api } from "../api/client"
import type { Video } from "../api/types"
import { VideoCard } from "../components/VideoCard"
import { VideoGridSkeleton } from "../components/VideoCardSkeleton"

const SKILLS = [
  { id: "all", label: "كل المستويات" },
  { id: "beginner", label: "مبتدئ" },
  { id: "intermediate", label: "متوسط" },
  { id: "advanced", label: "متقدم" },
  { id: "any", label: "غير محدد" },
]

function Hero() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-800/80 bg-gradient-to-bl from-sky-950/40 via-slate-900/60 to-indigo-950/40 p-7 md:p-10 animate-fade-in-up">
      <div className="absolute -top-20 -end-16 h-64 w-64 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="absolute -bottom-24 -start-10 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />
      <div className="relative max-w-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-pulse" />
          منصة بث للمطورين
        </span>
        <h1 className="mt-4 text-3xl md:text-4xl font-bold leading-tight">
          تعلّم، شارك، و<span className="text-gradient">ابثّ مباشرة</span> مع مجتمع المطورين
        </h1>
        <p className="mt-3 text-slate-400 text-sm md:text-base leading-relaxed">
          فيديوهات تعليمية، مقاطع قصيرة، وبث مباشر — مع وصف يدعم Markdown وكتل كود،
          مستوى مهارة، ولغة برمجة لكل محتوى.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            to="/upload"
            className="press btn-shine rounded-xl bg-gradient-to-l from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 px-5 py-2.5 text-sm font-semibold shadow-lg shadow-sky-900/30 transition-colors"
          >
            ابدأ بالرفع
          </Link>
          <Link
            to="/live"
            className="press rounded-xl border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 px-5 py-2.5 text-sm font-semibold transition-colors flex items-center gap-2"
          >
            <span className="h-2 w-2 rounded-full bg-rose-500 glow-pulse" />
            شاهد البث المباشر
          </Link>
        </div>
      </div>
    </div>
  )
}

export function HomePage() {
  const [params] = useSearchParams()
  const qParam = params.get("q") || undefined
  const [skill, setSkill] = useState("all")
  const [lang, setLang] = useState("")
  const [items, setItems] = useState<Video[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancel = false
    setError(null)
    setLoading(true)
    api
      .videos({
        q: qParam,
        skill: skill === "all" ? undefined : skill,
        lang: lang.trim() || undefined,
      })
      .then((r) => {
        if (!cancel) setItems(r)
      })
      .catch((e: Error) => {
        if (!cancel) setError(e.message)
      })
      .finally(() => {
        if (!cancel) setLoading(false)
      })
    return () => {
      cancel = true
    }
  }, [qParam, skill, lang])

  return (
    <div className="space-y-6">
      {!qParam ? <Hero /> : null}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between animate-fade-in-up">
        <div className="flex flex-wrap gap-2">
          {SKILLS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSkill(s.id)}
              className={`press rounded-full px-4 py-1.5 text-xs font-medium border transition-all duration-200 ${
                skill === s.id
                  ? "bg-sky-600 border-sky-500 text-white shadow-md shadow-sky-900/30"
                  : "border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="lang" className="text-xs text-slate-500 whitespace-nowrap">
            لغة الكود
          </label>
          <input
            id="lang"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            placeholder="python، rust، ..."
            className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-sm w-40 font-mono transition-all focus:outline-none focus:border-sky-500/60 focus:ring-2 focus:ring-sky-500/20"
          />
        </div>
      </div>

      {qParam ? (
        <p className="text-sm text-slate-500 animate-fade-in">
          نتائج البحث عن <span className="text-sky-400 font-medium">{qParam}</span>
        </p>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-rose-800 bg-rose-950/30 px-4 py-3 text-rose-200 text-sm animate-fade-in">
          {error}
        </div>
      ) : null}

      {loading ? (
        <VideoGridSkeleton count={8} />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/40 p-12 text-center animate-fade-in">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-500/10 border border-sky-500/20">
            <svg className="w-8 h-8 text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 01-1.125-1.125M3.375 19.5h7.5c.621 0 1.125-.504 1.125-1.125m-9.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-7.5A1.125 1.125 0 0112 18.375m9.75-12.75c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125m19.5 0v1.5c0 .621-.504 1.125-1.125 1.125M2.25 5.625v1.5c0 .621.504 1.125 1.125 1.125m0 0h17.25m-17.25 0h7.5c.621 0 1.125.504 1.125 1.125M3.375 8.25c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m0 0h7.5" />
            </svg>
          </div>
          <h3 className="font-semibold text-lg">لا توجد فيديوهات بعد</h3>
          <p className="text-slate-500 text-sm mt-1">
            كن أول من يشارك المحتوى — ارفع فيديو من قائمة «رفع فيديو».
          </p>
          <Link
            to="/upload"
            className="press btn-shine inline-block mt-4 rounded-xl bg-sky-600 hover:bg-sky-500 px-5 py-2.5 text-sm font-semibold transition-colors"
          >
            رفع فيديو
          </Link>
        </div>
      ) : (
        <div className="stagger grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {items.map((v) => (
            <VideoCard key={v.id} v={v} />
          ))}
        </div>
      )}
    </div>
  )
}
