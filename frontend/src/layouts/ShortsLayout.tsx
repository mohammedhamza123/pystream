import { Link, Outlet } from "react-router-dom"

export function ShortsLayout() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white pt-[env(safe-area-inset-top)]">
      <header className="shrink-0 flex items-center justify-between gap-2 px-3 py-2.5 border-b border-white/[0.07] bg-black/70 backdrop-blur-xl">
        <Link
          to="/"
          className="text-xs sm:text-sm text-white/70 hover:text-white px-2.5 py-1.5 rounded-xl hover:bg-white/[0.06] transition-colors font-medium"
        >
          فيديوهات طويلة
        </Link>
        <span className="font-bold text-[15px] tracking-tight text-transparent bg-clip-text bg-gradient-to-l from-pink-400 via-rose-400 to-orange-300">
          قصير
        </span>
        <Link
          to="/shorts/upload"
          className="rounded-full bg-gradient-to-l from-pink-600 to-rose-500 px-4 py-1.5 text-xs font-semibold shadow-lg shadow-pink-950/50 hover:brightness-110 transition-all"
        >
          إنشاء
        </Link>
      </header>
      <div className="flex-1 min-h-0 overflow-hidden">
        <Outlet />
      </div>
    </div>
  )
}
