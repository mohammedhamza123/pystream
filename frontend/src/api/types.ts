export type Video = {
  id: number
  channel_id: number
  title: string
  description: string
  file_name: string
  thumb_file: string | null
  duration_hint_sec: number
  views: number
  skill_level: string
  code_language: string | null
  tags: string[]
  created_at: string
  channel_handle: string
  channel_name: string
  likes_count: number
  dislikes_count: number
  user_like: boolean | null
}

export type Comment = {
  id: number
  video_id: number
  user_id: number
  username: string
  avatar_url: string | null
  parent_id: number | null
  content: string
  created_at: string
  replies: Comment[]
}

export type User = {
  id: number
  email: string
  username: string
  avatar_url: string | null
  created_at: string
}

export type Channel = {
  id: number
  user_id: number
  name: string
  handle: string
  description: string
  banner_url: string | null
  owner_username: string
  owner_avatar: string | null
  subscriber_count: number
  video_count: number
  short_count: number
  created_at: string
  subscribed: boolean | null
}

export type UserProfile = {
  id: number
  username: string
  avatar_url: string | null
  created_at: string
}

export type Profile = {
  user: UserProfile
  channel: Channel
}

export type Short = {
  id: number
  channel_id: number
  caption: string
  file_name: string
  thumb_file: string | null
  views: number
  created_at: string
  channel_handle: string
  channel_name: string
  channel_owner_username: string
  likes_count: number
  dislikes_count: number
  user_like: boolean | null
}

export type ShortComment = {
  id: number
  short_id: number
  user_id: number
  username: string
  avatar_url: string | null
  parent_id: number | null
  content: string
  created_at: string
  replies: ShortComment[]
}

export type DashboardVideoStat = {
  id: number
  title: string
  views: number
  likes_count: number
  created_at: string
}

export type DashboardShortStat = {
  id: number
  caption: string
  views: number
  likes_count: number
  created_at: string
}

export type DashboardCommentStat = {
  id: number
  content: string
  username: string
  target_type: string
  target_title: string
  created_at: string
}

export type CreatorDashboard = {
  channel_name: string
  channel_handle: string
  subscriber_count: number
  video_count: number
  short_count: number
  total_views: number
  total_likes: number
  live_streams_total: number
  top_videos: DashboardVideoStat[]
  recent_videos: DashboardVideoStat[]
  top_shorts: DashboardShortStat[]
  recent_comments: DashboardCommentStat[]
}

export type LiveStream = {
  id: number
  channel_id: number
  channel_handle: string
  channel_name: string
  owner_username: string
  owner_avatar: string | null
  title: string
  description: string
  status: string
  quality: string
  viewer_count: number
  peak_viewers: number
  started_at: string
  ended_at: string | null
}

export type LiveChatMessage = {
  username: string
  avatar_url: string | null
  content: string
  at: string
}
