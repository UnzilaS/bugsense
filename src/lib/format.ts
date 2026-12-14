/** Display formatting helpers shared by all screens. */

const REF_NOW = new Date("2026-12-14T09:00:00Z").getTime()

/** "3m ago", "5h ago", "2d ago", or a short date. Uses a fixed reference time while data is sample data. */
export function timeAgo(iso: string) {
  const diff = REF_NOW - new Date(iso).getTime()
  const abs = Math.abs(diff)
  const future = diff < 0
  const m = Math.round(abs / 60000)
  let s: string
  if (m < 1) s = "now"
  else if (m < 60) s = `${m}m`
  else if (m < 60 * 24) s = `${Math.round(m / 60)}h`
  else if (m < 60 * 24 * 30) s = `${Math.round(m / 1440)}d`
  else return formatDate(iso)
  if (s === "now") return "just now"
  return future ? `in ${s}` : `${s} ago`
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }) {
  return new Date(iso).toLocaleDateString("en-US", opts)
}

export function formatDuration(sec: number) {
  if (!sec) return "—"
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  if (h) return `${h}h ${m}m`
  if (m) return `${m}m ${s.toString().padStart(2, "0")}s`
  return `${s}s`
}

export const formatNumber = (n: number) => new Intl.NumberFormat("en-US").format(n)
export const formatCompact = (n: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n)
export const formatCurrency = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n)
