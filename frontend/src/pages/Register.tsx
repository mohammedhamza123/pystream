import { useMemo, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { AuthInput } from "../components/auth/AuthInput"
import { AuthLayout } from "../components/auth/AuthLayout"
import { useAuth } from "../context/AuthContext"

function passwordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: "", color: "" }
  let score = 0
  if (pw.length >= 6) score++
  if (pw.length >= 10) score++
  if (/[A-Z]/.test(pw) || /[a-z]/.test(pw)) score++
  if (/\d/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++

  if (score <= 1) return { score: 1, label: "ضعيفة", color: "bg-rose-500" }
  if (score <= 2) return { score: 2, label: "متوسطة", color: "bg-amber-500" }
  if (score <= 3) return { score: 3, label: "جيدة", color: "bg-sky-500" }
  return { score: 4, label: "قوية", color: "bg-emerald-500" }
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const strength = useMemo(() => passwordStrength(password), [password])

  const onAvatarPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (!f.type.startsWith("image/")) {
      setErr("يرجى اختيار صورة صالحة")
      return
    }
    if (f.size > 5 * 1024 * 1024) {
      setErr("حجم الصورة يجب أن يكون أقل من 5 ميجابايت")
      return
    }
    setAvatarFile(f)
    setAvatarPreview(URL.createObjectURL(f))
    setErr(null)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    setLoading(true)
    try {
      const fd = new FormData()
      fd.append("email", email)
      fd.append("username", username)
      fd.append("password", password)
      if (avatarFile) fd.append("avatar", avatarFile)
      await register(fd)
      navigate("/")
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "فشل إنشاء الحساب")
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout variant="register">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold text-white">إنشاء حساب جديد</h1>
        <p className="text-sm text-slate-400 mt-2">
          لديك حساب بالفعل؟{" "}
          <Link to="/login" className="text-sky-400 hover:text-sky-300 font-medium transition-colors">
            سجّل الدخول
          </Link>
        </p>
      </div>

      <form onSubmit={submit} className="space-y-5">
        {err ? (
          <div className="flex items-start gap-3 text-sm text-rose-300 bg-rose-950/50 border border-rose-900/60 rounded-xl px-4 py-3 animate-auth-shake">
            <svg className="w-5 h-5 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            <span>{err}</span>
          </div>
        ) : null}

        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="relative group"
          >
            <div className="h-24 w-24 rounded-full overflow-hidden border-2 border-slate-700 group-hover:border-sky-500 transition-colors bg-slate-800 flex items-center justify-center">
              {avatarPreview ? (
                <img src={avatarPreview} alt="" className="h-full w-full object-cover" />
              ) : (
                <svg className="w-10 h-10 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                </svg>
              )}
            </div>
            <span className="absolute -bottom-1 -end-1 h-8 w-8 rounded-full bg-sky-600 flex items-center justify-center shadow-lg">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
              </svg>
            </span>
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onAvatarPick} />
          <p className="text-xs text-slate-500">صورة الحساب (اختياري)</p>
        </div>

        <AuthInput
          id="email"
          label="البريد الإلكتروني"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          required
          icon={
            <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
            </svg>
          }
        />

        <AuthInput
          id="username"
          label="اسم المستخدم"
          value={username}
          onChange={setUsername}
          autoComplete="username"
          required
          minLength={2}
          hint="سيظهر في رابط قناتك: /u/اسمك"
          icon={
            <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
            </svg>
          }
        />

        <div>
          <AuthInput
            id="password"
            label="كلمة المرور"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            required
            minLength={6}
            hint="6 أحرف على الأقل"
            icon={
              <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
              </svg>
            }
          />
          {password ? (
            <div className="mt-2.5 flex items-center gap-2">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                      i <= strength.score ? strength.color : "bg-slate-800"
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs text-slate-500 w-10 text-start">{strength.label}</span>
            </div>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="relative w-full rounded-xl bg-gradient-to-l from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 py-3.5 text-sm font-semibold text-white shadow-lg shadow-sky-900/30 transition-all duration-200 hover:shadow-sky-800/40 disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98]"
        >
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              جاري إنشاء الحساب...
            </span>
          ) : (
            "إنشاء الحساب"
          )}
        </button>
      </form>

      <div className="mt-6 pt-6 border-t border-slate-800/80 text-center">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
          العودة للرئيسية
        </Link>
      </div>
    </AuthLayout>
  )
}
