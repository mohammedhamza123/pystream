import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { BroadcastDock } from "./BroadcastDock"
import { UserAvatar } from "./UserAvatar"
import {
  DashboardIcon,
  HomeIcon,
  LiveIcon,
  LogoutIcon,
  ProfileIcon,
  SearchIcon,
  ShortsIcon,
  UploadIcon,
} from "./NavIcons"

function SearchBar() {
  const navigate = useNavigate()
  return (
    <form
      className="flex-1 max-w-xl flex items-center gap-2 group"
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        const q = String(fd.get("q") || "").trim()
        navigate(q ? `/?q=${encodeURIComponent(q)}` : "/")
      }}
    >
      <div className="relative flex-1">
        <span className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3.5 text-slate-500 group-focus-within:text-sky-400 transition-colors">
          <SearchIcon />
        </span>
        <input
          name="q"
          placeholder="ابحث في PyStream..."
          className="w-full rounded-full bg-slate-900/80 border border-slate-700/80 ps-10 pe-4 py-2.5 text-sm transition-all duration-200 focus:outline-none focus:border-sky-500/60 focus:ring-2 focus:ring-sky-500/20 focus:bg-slate-900 hover:border-slate-600 placeholder:text-slate-500"
        />
      </div>
      <button
        type="submit"
        className="press btn-shine rounded-full bg-slate-800 border border-slate-700 px-5 py-2.5 text-sm font-medium hover:bg-slate-700 hover:border-slate-600 transition-colors"
      >
        بحث
      </button>
    </form>
  )
}

type NavItem = {
  to: string
  label: string
  icon: React.ReactNode
  end?: boolean
  badge?: React.ReactNode
}

export function Layout() {
  const { user, logout } = useAuth()
  const location = useLocation()

  const navCls = ({ isActive }: { isActive: boolean }) =>
    `nav-link flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
      isActive
        ? "nav-link-active bg-slate-800/80 text-white shadow-sm"
        : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
    }`

  const mainNav: NavItem[] = [
    { to: "/", label: "الرئيسية", icon: <HomeIcon />, end: true },
    { to: "/shorts", label: "قصير", icon: <ShortsIcon /> },
    {
      to: "/live",
      label: "بث مباشر",
      icon: <LiveIcon />,
      badge: <span className="h-2 w-2 rounded-full bg-rose-500 glow-pulse" />,
    },
    { to: "/upload", label: "رفع فيديو", icon: <UploadIcon /> },
  ]

  const userNav: NavItem[] = [
    { to: "/dashboard", label: "لوحة التحكم", icon: <DashboardIcon /> },
    { to: "/profile", label: "ملفي", icon: <ProfileIcon /> },
  ]

  return (
    <div className="flex min-h-screen bg-orbs">
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-s border-slate-800/80 bg-slate-950/80 backdrop-blur-xl p-3 gap-1 sticky top-0 h-screen overflow-y-auto z-20">
        <Link to="/" className="flex items-center gap-3 px-2 py-3 mb-2 group">
          <span className="relative h-10 w-10 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-900/40 group-hover:shadow-sky-700/50 transition-all duration-300 group-hover:scale-105">
            <span className="absolute inset-0 rounded-2xl bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
          </span>
          <div>
            <div className="font-bold tracking-tight text-gradient">PyStream</div>
            <div className="text-[11px] text-slate-500">بث احترافي للمطورين</div>
          </div>
        </Link>

        <nav className="flex flex-col gap-1">
          {mainNav.map((item) => (
            <NavLink key={item.to} to={item.to} className={navCls} end={item.end}>
              {item.icon}
              <span className="flex-1">{item.label}</span>
              {item.badge}
            </NavLink>
          ))}
        </nav>

        {user ? (
          <>
            <div className="my-3 h-px bg-slate-800/80" />
            <p className="px-3 pb-1 text-[11px] font-medium text-slate-600">حسابي</p>
            <nav className="flex flex-col gap-1">
              {userNav.map((item) => (
                <NavLink key={item.to} to={item.to} className={navCls}>
                  {item.icon}
                  <span className="flex-1">{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </>
        ) : null}

        <div className="mt-auto pt-4">
          {user ? (
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3">
              <Link
                to={`/u/${encodeURIComponent(user.username)}`}
                className="flex items-center gap-2.5 group"
              >
                <UserAvatar name={user.username} avatarUrl={user.avatar_url} size="md" ring />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate group-hover:text-sky-300 transition-colors">
                    {user.username}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">عرض الملف</div>
                </div>
              </Link>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-slate-900/80 to-sky-950/30 p-4 text-center space-y-2">
              <p className="text-xs text-slate-400">انضم إلى مجتمع المطورين</p>
              <Link
                to="/register"
                className="press btn-shine block rounded-xl bg-gradient-to-l from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 py-2 text-xs font-semibold shadow-lg shadow-sky-900/30 transition-colors"
              >
                إنشاء حساب
              </Link>
            </div>
          )}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="sticky top-0 z-30 flex items-center gap-4 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl px-4 py-3">
          <div className="flex items-center gap-2 md:hidden shrink-0">
            <Link to="/" className="font-bold text-gradient">
              PyStream
            </Link>
            <Link
              to="/shorts"
              className="text-xs font-semibold text-pink-400 px-2 py-1 rounded-lg bg-pink-500/10"
            >
              قصير
            </Link>
          </div>
          <SearchBar />
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <Link
                  to={`/u/${encodeURIComponent(user.username)}`}
                  className="flex items-center gap-2 text-sm text-slate-300 hover:text-white font-medium press"
                >
                  <UserAvatar name={user.username} avatarUrl={user.avatar_url} size="sm" ring />
                  <span className="hidden sm:inline">{user.username}</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="press flex items-center gap-1.5 rounded-full border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-900 hover:border-slate-600 transition-colors"
                >
                  <LogoutIcon />
                  <span className="hidden sm:inline">خروج</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="press rounded-full border border-slate-700 px-4 py-1.5 text-xs hover:bg-slate-900 hover:border-slate-600 transition-colors"
                >
                  دخول
                </Link>
                <Link
                  to="/register"
                  className="press btn-shine rounded-full bg-gradient-to-l from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 px-4 py-1.5 text-xs font-semibold shadow-lg shadow-sky-900/30 transition-colors"
                >
                  تسجيل
                </Link>
              </>
            )}
          </div>
        </header>

        <main key={location.pathname} className="flex-1 p-4 md:p-6 animate-fade-in">
          <Outlet />
        </main>

        <nav className="md:hidden sticky bottom-0 z-30 flex items-center justify-around border-t border-slate-800/80 bg-slate-950/90 backdrop-blur-xl px-2 py-2">
          {mainNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[10px] font-medium transition-colors ${
                  isActive ? "text-sky-400" : "text-slate-500 hover:text-slate-300"
                }`
              }
            >
              {item.icon}
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <BroadcastDock />
    </div>
  )
}
