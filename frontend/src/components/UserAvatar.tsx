import { mediaAvatarUrl } from "../api/client"

type Size = "xs" | "sm" | "md" | "lg" | "xl"

const sizeCls: Record<Size, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-24 w-24 md:h-28 md:w-28 text-3xl",
  xl: "h-28 w-28 text-3xl",
}

type UserAvatarProps = {
  name: string
  avatarUrl?: string | null
  size?: Size
  className?: string
  ring?: boolean
}

export function UserAvatar({
  name,
  avatarUrl,
  size = "md",
  className = "",
  ring = false,
}: UserAvatarProps) {
  const src = mediaAvatarUrl(avatarUrl)
  const initial = name.slice(0, 1).toUpperCase()
  const base = `${sizeCls[size]} rounded-full shrink-0 flex items-center justify-center font-bold overflow-hidden ${className}`

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${base} object-cover ${ring ? "border-2 border-white/20" : ""}`}
      />
    )
  }

  return (
    <span
      className={`${base} bg-gradient-to-br from-sky-500 to-indigo-600 text-white ${ring ? "border-2 border-white/20" : ""}`}
    >
      {initial}
    </span>
  )
}
