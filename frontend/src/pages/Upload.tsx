import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { api } from "../api/client"
import { useAuth } from "../context/AuthContext"

export function UploadPage() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [skill, setSkill] = useState("any")
  const [codeLang, setCodeLang] = useState("")
  const [tags, setTags] = useState("")
  const [durationHint, setDurationHint] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [thumb, setThumb] = useState<File | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!ready) {
    return <p className="text-slate-400">...</p>
  }

  if (!user) {
    return (
      <p className="text-slate-400">
        <Link to="/login" className="text-sky-400">
          سجّل الدخول
        </Link>{" "}
        لرفع فيديوهات.
      </p>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!file) {
      setErr("اختر ملف فيديو")
      return
    }
    setBusy(true)
    try {
      const fd = new FormData()
      fd.append("title", title)
      fd.append("description", description)
      fd.append("skill_level", skill)
      if (codeLang.trim()) fd.append("code_language", codeLang.trim())
      fd.append("tags", tags)
      fd.append("duration_hint_sec", String(durationHint))
      fd.append("video", file)
      if (thumb) fd.append("thumbnail", thumb)
      const v = await api.uploadVideo(fd)
      navigate(`/watch/${v.id}`)
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "فشل الرفع")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">رفع فيديو</h1>
        <p className="text-sm text-slate-500 mt-1">
          الصيغ المدعومة: mp4, webm, mov, mkv. يمكنك كتابة الوصف بـ Markdown مع أكواد.
        </p>
      </div>
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        {err ? (
          <div className="text-sm text-rose-400 bg-rose-950/40 border border-rose-900 rounded-lg px-3 py-2">
            {err}
          </div>
        ) : null}
        <div>
          <label className="text-xs text-slate-500">العنوان</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            required
          />
        </div>
        <div>
          <label className="text-xs text-slate-500">الوصف (Markdown)</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={6}
            className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm font-mono text-xs"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-slate-500">مستوى المهارة</label>
            <select
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            >
              <option value="any">عام</option>
              <option value="beginner">مبتدئ</option>
              <option value="intermediate">متوسط</option>
              <option value="advanced">متقدم</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500">لغة البرمجة (اختياري)</label>
            <input
              value={codeLang}
              onChange={(e) => setCodeLang(e.target.value)}
              placeholder="python"
              className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-slate-500">وسوم مفصولة بفاصلة</label>
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="fastapi, asyncio, web"
              className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500">تلميح مدة (ثوانٍ)</label>
            <input
              type="number"
              min={0}
              value={durationHint}
              onChange={(e) => setDurationHint(Number(e.target.value))}
              className="mt-1 w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="text-xs text-slate-500">ملف الفيديو</label>
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mkv"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm text-slate-400"
            required
          />
        </div>
        <div>
          <label className="text-xs text-slate-500">صورة مصغرة (اختياري)</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setThumb(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm text-slate-400"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-6 py-2.5 text-sm font-medium"
        >
          {busy ? "جاري الرفع..." : "نشر"}
        </button>
      </form>
    </div>
  )
}
