import { useEffect, useState } from "react"
import { Link, Navigate } from "react-router-dom"
import { api } from "../api/client"
import type { CreatorDashboard } from "../api/types"
import { useAuth } from "../context/AuthContext"
import { formatCount } from "../lib/format"

function StatCard({ label, value, accent }: { label: string; value: string | number; accent?: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <p className={`text-2xl font-bold tabular-nums ${accent ?? "text-white"}`}>{value}</p>
    </div>
  )
}

function BarChart({ items, labelKey, valueKey }: { items: { [k: string]: string | number }[]; labelKey: string; valueKey: string }) {
  const max = Math.max(...items.map((i) => Number(i[valueKey])), 1)
  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <div key={idx}>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-400 truncate max-w-[70%]">{String(item[labelKey])}</span>
            <span className="text-slate-500 tabular-nums">{formatCount(Number(item[valueKey]))}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-l from-sky-500 to-indigo-500 transition-all duration-500"
              style={{ width: `${(Number(item[valueKey]) / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

export function DashboardPage() {
  const { user, ready } = useAuth()
  const [data, setData] = useState<CreatorDashboard | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    void api.dashboard().then(setData).catch((e: Error) => setErr(e.message))
  }, [user])

  if (!ready) return <p className="text-slate-400">جاري التحميل...</p>
  if (!user) return <Navigate to="/login" replace />

  if (err) return <p className="text-rose-400">{err}</p>
  if (!data) return <p className="text-slate-400">جاري تحميل لوحة التحكم...</p>

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">لوحة تحكم المنشئ</h1>
          <p className="text-sm text-slate-500 mt-1">
            قناة{" "}
            <Link to={`/c/${data.channel_handle}`} className="text-sky-400 hover:underline">
              {data.channel_name}
            </Link>
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/live/broadcast"
            className="rounded-xl bg-gradient-to-l from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 px-4 py-2.5 text-sm font-semibold shadow-lg shadow-rose-900/30"
          >
            بدء بث مباشر
          </Link>
          <Link
            to="/upload"
            className="rounded-xl border border-slate-700 hover:bg-slate-900 px-4 py-2.5 text-sm font-medium"
          >
            رفع فيديو
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard label="المشتركون" value={formatCount(data.subscriber_count)} accent="text-sky-400" />
        <StatCard label="إجمالي المشاهدات" value={formatCount(data.total_views)} accent="text-emerald-400" />
        <StatCard label="الإعجابات" value={formatCount(data.total_likes)} accent="text-pink-400" />
        <StatCard label="الفيديوهات" value={data.video_count} />
        <StatCard label="المقاطع القصيرة" value={data.short_count} />
        <StatCard label="البثوث المباشرة" value={data.live_streams_total} accent="text-rose-400" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h2 className="font-semibold mb-4">أفضل الفيديوهات</h2>
          {data.top_videos.length ? (
            <BarChart
              items={data.top_videos.map((v) => ({ title: v.title, views: v.views }))}
              labelKey="title"
              valueKey="views"
            />
          ) : (
            <p className="text-sm text-slate-500">لا توجد فيديوهات بعد</p>
          )}
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h2 className="font-semibold mb-4">أفضل المقاطع القصيرة</h2>
          {data.top_shorts.length ? (
            <BarChart
              items={data.top_shorts.map((s) => ({ title: s.caption, views: s.views }))}
              labelKey="title"
              valueKey="views"
            />
          ) : (
            <p className="text-sm text-slate-500">لا توجد مقاطع بعد</p>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h2 className="font-semibold mb-4">آخر الفيديوهات</h2>
          <ul className="space-y-3">
            {data.recent_videos.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-3 text-sm border-b border-slate-800/80 pb-2">
                <Link to={`/watch/${v.id}`} className="hover:text-sky-400 truncate flex-1">
                  {v.title}
                </Link>
                <span className="text-slate-500 tabular-nums shrink-0">{formatCount(v.views)} مشاهدة</span>
              </li>
            ))}
            {!data.recent_videos.length ? (
              <li className="text-sm text-slate-500">لا توجد فيديوهات</li>
            ) : null}
          </ul>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h2 className="font-semibold mb-4">آخر التعليقات</h2>
          <ul className="space-y-3">
            {data.recent_comments.map((c) => (
              <li key={`${c.target_type}-${c.id}`} className="text-sm border-b border-slate-800/80 pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-200">{c.username}</span>
                  <span className="text-[10px] text-slate-600 px-1.5 py-0.5 rounded bg-slate-800">
                    {c.target_type === "video" ? "فيديو" : "قصير"}
                  </span>
                </div>
                <p className="text-slate-400 mt-1 line-clamp-2">{c.content}</p>
                <p className="text-xs text-slate-600 mt-0.5 truncate">على: {c.target_title}</p>
              </li>
            ))}
            {!data.recent_comments.length ? (
              <li className="text-sm text-slate-500">لا توجد تعليقات</li>
            ) : null}
          </ul>
        </div>
      </div>
    </div>
  )
}
