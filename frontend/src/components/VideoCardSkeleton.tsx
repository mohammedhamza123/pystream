export function VideoCardSkeleton() {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 overflow-hidden">
      <div className="aspect-video skeleton" />
      <div className="p-3 flex gap-3">
        <div className="h-9 w-9 rounded-full skeleton shrink-0" />
        <div className="flex-1 space-y-2 pt-0.5">
          <div className="h-3.5 w-full rounded skeleton" />
          <div className="h-3.5 w-2/3 rounded skeleton" />
          <div className="h-3 w-1/2 rounded skeleton mt-2" />
        </div>
      </div>
    </div>
  )
}

export function VideoGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <VideoCardSkeleton key={i} />
      ))}
    </div>
  )
}
