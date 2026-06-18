import type {
  Channel,
  Comment,
  CreatorDashboard,
  LiveStream,
  Profile,
  Short,
  ShortComment,
  User,
  Video,
} from "./types"

const TOKEN_KEY = "pystream_token"

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(t: string | null) {
  if (t) localStorage.setItem(TOKEN_KEY, t)
  else localStorage.removeItem(TOKEN_KEY)
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const isAuthRoute =
    path.startsWith("/auth/login") || path.startsWith("/auth/register")
  if (!isAuthRoute) {
    const t = getToken()
    if (t) headers.set("Authorization", `Bearer ${t}`)
  }
  const res = await fetch(path, { ...init, headers })
  if (!res.ok) {
    let msg = res.statusText
    try {
      const j = await res.json()
      if (j && typeof j.detail === "string") msg = j.detail
      else if (Array.isArray(j?.detail)) msg = j.detail.map((d: { msg?: string }) => d.msg).join(", ")
    } catch {
      /* use status */
    }
    throw new Error(msg)
  }
  if (res.status === 204) return undefined as T
  const ct = res.headers.get("content-type")
  if (!ct?.includes("application/json")) return undefined as T
  return res.json() as Promise<T>
}

export const api = {
  register: (form: FormData) =>
    apiFetch<{ access_token: string }>("/auth/register", {
      method: "POST",
      body: form,
    }),

  login: (email: string, password: string) =>
    apiFetch<{ access_token: string }>("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),

  me: () => apiFetch<User>("/auth/me"),

  videos: (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") q.set(k, v)
    })
    const s = q.toString()
    return apiFetch<Video[]>(`/videos${s ? `?${s}` : ""}`)
  },

  video: (id: number) => apiFetch<Video>(`/videos/${id}`),

  view: (id: number) =>
    apiFetch<{ views: number }>(`/videos/${id}/view`, { method: "POST" }),

  like: (id: number, isLike: boolean) =>
    apiFetch<Video>(`/videos/${id}/like?is_like=${isLike}`, { method: "POST" }),

  comments: (id: number) => apiFetch<Comment[]>(`/videos/${id}/comments`),

  addComment: (id: number, content: string, parentId?: number) =>
    apiFetch<Comment>(`/videos/${id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, parent_id: parentId ?? null }),
    }),

  channelByHandle: (handle: string) =>
    apiFetch<Channel>(`/channels/by-handle/${encodeURIComponent(handle)}`),

  profile: (username: string) =>
    apiFetch<Profile>(`/profile/${encodeURIComponent(username)}`),

  myChannel: () => apiFetch<Channel>("/channels/me"),

  updateChannel: (name?: string, description?: string) =>
    apiFetch<Channel>("/channels/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    }),

  subscribe: (channelId: number) =>
    apiFetch<{ subscribed: boolean }>(`/channels/${channelId}/subscribe`, {
      method: "POST",
    }),

  uploadVideo: (form: FormData) =>
    apiFetch<Video>("/videos", { method: "POST", body: form }),

  shorts: (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") q.set(k, v)
    })
    const s = q.toString()
    return apiFetch<Short[]>(`/shorts${s ? `?${s}` : ""}`)
  },

  short: (id: number) => apiFetch<Short>(`/shorts/${id}`),

  shortView: (id: number) =>
    apiFetch<{ views: number }>(`/shorts/${id}/view`, { method: "POST" }),

  shortLike: (id: number, isLike: boolean) =>
    apiFetch<Short>(`/shorts/${id}/like?is_like=${isLike}`, { method: "POST" }),

  shortComments: (id: number) => apiFetch<ShortComment[]>(`/shorts/${id}/comments`),

  addShortComment: (id: number, content: string, parentId?: number) =>
    apiFetch<ShortComment>(`/shorts/${id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, parent_id: parentId ?? null }),
    }),

  uploadShort: (form: FormData) =>
    apiFetch<Short>("/shorts", { method: "POST", body: form }),

  dashboard: () => apiFetch<CreatorDashboard>("/dashboard/me"),

  liveStreams: (status = "live") =>
    apiFetch<LiveStream[]>(`/live?status=${encodeURIComponent(status)}`),

  liveStream: (id: number) => apiFetch<LiveStream>(`/live/${id}`),

  startLive: (title: string, description = "", quality = "720p") =>
    apiFetch<LiveStream>("/live", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, quality }),
    }),

  endLive: (id: number) =>
    apiFetch<{ ok: boolean }>(`/live/${id}/end`, { method: "POST" }),
}

export function mediaVideoUrl(id: number) {
  return `/media/video/${id}`
}

export function mediaShortUrl(id: number) {
  return `/media/short/${id}`
}

export function mediaThumbUrl(name: string | null) {
  if (!name) return null
  return `/media/thumb/${encodeURIComponent(name)}`
}

export function mediaAvatarUrl(name: string | null | undefined) {
  if (!name) return null
  return `/media/avatar/${encodeURIComponent(name)}`
}

export function liveWsUrl(path: string) {
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:"
  return `${proto}//${window.location.host}${path}`
}
