import { Link } from "react-router-dom"

type AuthLayoutProps = {
  children: React.ReactNode
  variant: "login" | "register"
}

const features = [
  { icon: "🎬", text: "ارفع وشارك دروسك البرمجية" },
  { icon: "⚡", text: "مقاطع قصيرة بتجربة سلسة" },
  { icon: "💻", text: "وصف Markdown مع كتل كود" },
  { icon: "🌐", text: "مجتمع مطورين عربي" },
]

export function AuthLayout({ children, variant }: AuthLayoutProps) {
  const isLogin = variant === "login"

  return (
    <div className="min-h-screen flex bg-slate-950">
      {/* Decorative background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="auth-orb auth-orb-1" />
        <div className="auth-orb auth-orb-2" />
        <div className="auth-orb auth-orb-3" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900/50 via-slate-950 to-slate-950" />
      </div>

      <div className="relative flex flex-1 flex-col lg:flex-row">
        {/* Hero panel */}
        <div className="hidden lg:flex lg:w-[45%] xl:w-[42%] flex-col justify-between p-10 xl:p-14 border-e border-slate-800/60">
          <div>
            <Link to="/" className="inline-flex items-center gap-3 group">
              <span className="h-11 w-11 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-900/40 group-hover:shadow-sky-800/50 transition-shadow" />
              <div>
                <div className="text-xl font-bold tracking-tight">PyStream</div>
                <div className="text-xs text-slate-500">بث احترافي للمطورين</div>
              </div>
            </Link>
          </div>

          <div className="space-y-8">
            <div>
              <h2 className="text-3xl xl:text-4xl font-bold leading-tight">
                {isLogin ? (
                  <>
                    مرحباً بعودتك
                    <span className="block text-transparent bg-clip-text bg-gradient-to-l from-sky-400 to-indigo-400 mt-1">
                      استمر في رحلتك التعليمية
                    </span>
                  </>
                ) : (
                  <>
                    انضم إلى المجتمع
                    <span className="block text-transparent bg-clip-text bg-gradient-to-l from-sky-400 to-indigo-400 mt-1">
                      وابدأ مشاركة معرفتك
                    </span>
                  </>
                )}
              </h2>
              <p className="mt-4 text-slate-400 leading-relaxed max-w-md">
                {isLogin
                  ? "سجّل دخولك لمتابعة قنواتك المفضلة، رفع المحتوى، والتفاعل مع مجتمع المطورين."
                  : "أنشئ حسابك مجاناً وابدأ برفع فيديوهاتك التعليمية ومقاطعك القصيرة في دقائق."}
              </p>
            </div>

            <ul className="space-y-4">
              {features.map((f) => (
                <li key={f.text} className="flex items-center gap-3 text-sm text-slate-300">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800/80 border border-slate-700/50 text-base">
                    {f.icon}
                  </span>
                  {f.text}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-slate-600">
            © {new Date().getFullYear()} PyStream — منصة بث للمطورين
          </p>
        </div>

        {/* Form panel */}
        <div className="flex flex-1 flex-col justify-center px-5 py-10 sm:px-8 lg:px-12 xl:px-20">
          {/* Mobile logo */}
          <div className="lg:hidden mb-8 text-center">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-900/40" />
              <span className="text-lg font-bold">PyStream</span>
            </Link>
          </div>

          <div className="w-full max-w-md mx-auto">
            <div className="auth-card rounded-2xl border border-slate-800/80 bg-slate-900/40 backdrop-blur-xl p-7 sm:p-8 shadow-2xl shadow-black/20">
              {children}
            </div>

            <p className="mt-6 text-center text-xs text-slate-600">
              بالمتابعة، أنت توافق على{" "}
              <span className="text-slate-500">شروط الاستخدام</span> و{" "}
              <span className="text-slate-500">سياسة الخصوصية</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
