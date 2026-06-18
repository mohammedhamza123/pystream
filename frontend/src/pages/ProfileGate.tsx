import { Navigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"

export function ProfileGate() {
  const { user, ready } = useAuth()
  if (!ready) {
    return <p className="text-slate-500 text-sm p-8">...</p>
  }
  if (!user) {
    return <Navigate to="/login" replace />
  }
  return <Navigate to={`/u/${encodeURIComponent(user.username)}`} replace />
}
