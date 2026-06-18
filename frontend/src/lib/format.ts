export function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")} ألف`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)} ألف`
  return String(n)
}
