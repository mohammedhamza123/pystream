export function IconHeart({ filled }: { filled?: boolean }) {
  return (
    <svg
      className="h-6 w-6"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 0 : 1.8}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
      />
    </svg>
  )
}

export function IconThumbDown({ active }: { active?: boolean }) {
  return (
    <svg
      className={`h-6 w-6 ${active ? "text-white" : "text-white/90"}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10 14H5.236a2 2 0 01-1.789-2.894l3.5-7A2 2 0 018.736 3h4.018c.437 0 .866.096 1.263.281L19 5v11m-9 1v-7m0 0v6a2 2 0 002 2h.5a2 2 0 002-2v-7m-4 0H9"
      />
    </svg>
  )
}

export function IconComment() {
  return (
    <svg
      className="h-6 w-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7.5 8.25h9m-9 3.75h5.25m-6.75 6 .75-3H18a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 18 4.5H6A2.25 2.25 0 0 0 3.75 6.75v9A2.25 2.25 0 0 0 6 18Z"
      />
    </svg>
  )
}

export function IconVolume({ muted }: { muted: boolean }) {
  return muted ? (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M13.5 4.06c0-1.336-1.616-2.01-2.562-1.05l-4.74 4.69H4.5A1.5 1.5 0 003 9.19v5.62a1.5 1.5 0 001.5 1.5h1.69l4.74 4.69c.947.96 2.562.286 2.562-1.05V4.06zM19.53 9.53a.75.75 0 10-1.06-1.06L16 10.94l-2.47-2.47a.75.75 0 10-1.06 1.06L14.94 12l-2.47 2.47a.75.75 0 101.06 1.06L16 13.06l2.47 2.47a.75.75 0 101.06-1.06L17.06 12l2.47-2.47z" />
    </svg>
  ) : (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M13.5 4.06c0-1.336-1.616-2.01-2.562-1.05l-4.74 4.69H4.5A1.5 1.5 0 003 9.19v5.62a1.5 1.5 0 001.5 1.5h1.69l4.74 4.69c.947.96 2.562.286 2.562-1.05V4.06zM16.25 9.75a.75.75 0 011.5 0v4.5a.75.75 0 01-1.5 0v-4.5zm2.206-3.856a.75.75 0 011.043.209A9.784 9.784 0 0121.75 12a9.784 9.784 0 01-2.291 6.897.75.75 0 11-1.252-.83 8.284 8.284 0 001.793-6.067 8.284 8.284 0 00-1.793-6.067.75.75 0 01.209-1.043z" />
    </svg>
  )
}
