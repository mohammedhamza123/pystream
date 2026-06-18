import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { Layout } from "./components/Layout"
import { ShortsLayout } from "./layouts/ShortsLayout"
import { AuthProvider } from "./context/AuthContext"
import { BroadcastProvider } from "./context/BroadcastContext"
import { ChannelPage } from "./pages/Channel"
import { DashboardPage } from "./pages/Dashboard"
import { HomePage } from "./pages/Home"
import { LiveBroadcastPage } from "./pages/LiveBroadcast"
import { LiveListPage } from "./pages/LiveList"
import { LiveWatchPage } from "./pages/LiveWatch"
import { LoginPage } from "./pages/Login"
import { ProfileGate } from "./pages/ProfileGate"
import { ProfilePage } from "./pages/Profile"
import { RegisterPage } from "./pages/Register"
import { ShortsFeed } from "./pages/ShortsFeed"
import { UploadPage } from "./pages/Upload"
import { UploadShortPage } from "./pages/UploadShort"
import { WatchPage } from "./pages/Watch"

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <BroadcastProvider>
        <Routes>
          <Route path="/shorts" element={<ShortsLayout />}>
            <Route index element={<ShortsFeed />} />
            <Route path="upload" element={<UploadShortPage />} />
            <Route path="*" element={<Navigate to="/shorts" replace />} />
          </Route>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="watch/:id" element={<WatchPage />} />
            <Route path="upload" element={<UploadPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="live" element={<LiveListPage />} />
            <Route path="live/broadcast" element={<LiveBroadcastPage />} />
            <Route path="live/:id" element={<LiveWatchPage />} />
            <Route path="profile" element={<ProfileGate />} />
            <Route path="u/:username" element={<ProfilePage />} />
            <Route path="c/:handle" element={<ChannelPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
        </BroadcastProvider>
      </BrowserRouter>
    </AuthProvider>
  )
}
