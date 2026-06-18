import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { api } from "../api/client"
import { useAuth } from "../context/AuthContext"

export function UploadShortPage() {
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [caption, setCaption] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [thumb, setThumb] = useState<File | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!ready) return <p className="text-slate-500 text-center p-8">...</p>

  if (!user) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-slate-400 text-sm">
          <Link to="/login" className="text-pink-400">
            سجّل الدخول
          </Link>{" "}
          لرفع مقاطع قصيرة.
        </p>
        <Link to="/shorts" className="text-xs text-slate-500">
          ← رجوع
        </Link>
      </div>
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
      fd.append("caption", caption)
      fd.append("video", file)
      if (thumb) fd.append("thumbnail", thumb)
      await api.uploadShort(fd)
      navigate("/shorts", { replace: true })
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "فشل الرفع")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto p-4 pb-24">
      <div className="max-w-md mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <Link to="/shorts" className="text-sm text-slate-400">
            ← رجوع
          </Link>
        </div>
        <h1 className="text-lg font-bold">رفع مقطع قصير</h1>
        <p className="text-xs text-slate-500">
          يُخزَّن في قسم «قصير» فقط وليس ضمن فيديوهات الموقع الطويلة.
        </p>
        <form onSubmit={submit} className="space-y-4">
          {err ? (
            <div className="text-sm text-rose-300 bg-rose-950/40 border border-rose-800 rounded-lg px-3 py-2">
              {err}
            </div>
          ) : null}
          <div>
            <label className="text-xs text-slate-500">وصف / تعليق على المقطع</label>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={4}
              maxLength={2000}
              className="mt-1 w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500">الفيديو (عمودي يُفضّل)</label>
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime,.mkv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-xs text-slate-400"
              required
            />
          </div>
          <div>
            <label className="text-xs text-slate-500">صورة مصغرة (اختياري)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setThumb(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-xs text-slate-400"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-gradient-to-l from-pink-600 to-rose-600 py-3 text-sm font-semibold disabled:opacity-50"
          >
            {busy ? "جاري النشر..." : "نشر في «قصير»"}
          </button>
        </form>
      </div>
    </div>
  )
}
