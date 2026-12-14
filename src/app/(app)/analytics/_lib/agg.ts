import type { AnalyticsData } from "./load"

export const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

export function scope(data: AnalyticsData, project: string) {
  return project === "all" ? data.projects : data.projects.filter((p) => p.key === project)
}

/** Sum daily execution results across projects, keeping the last `days`. */
export function executionTrend(projects: AnalyticsData["projects"], days: number) {
  const by = new Map<string, { day: string; label: string; passed: number; failed: number; blocked: number }>()
  for (const p of projects)
    for (const t of p.analytics.executionTrend.slice(-days)) {
      const row = by.get(t.day) ?? { day: t.day, label: dayLabel(t.day), passed: 0, failed: 0, blocked: 0 }
      row.passed += t.passed
      row.failed += t.failed
      row.blocked += t.blocked
      by.set(t.day, row)
    }
  return [...by.values()].sort((a, b) => a.day.localeCompare(b.day)).map((r) => {
    const n = r.passed + r.failed + r.blocked
    return { ...r, rate: n ? Math.round((r.passed / n) * 1000) / 10 : 0 }
  })
}

export function sumBy<T extends { count: number }>(rows: T[], key: (r: T) => string) {
  const out = new Map<string, number>()
  for (const r of rows) out.set(key(r), (out.get(key(r)) ?? 0) + r.count)
  return out
}

export function mttrDays(projects: AnalyticsData["projects"]) {
  const v = projects.map((p) => p.analytics.summary.meanTimeToResolveHours).filter((x): x is number => x != null)
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length / 24) * 10) / 10 : null
}

export const healthOf = (passRate: number, coverage: number, executed: number) =>
  !executed ? "at_risk" : passRate >= 90 && coverage >= 75 ? "healthy" : passRate >= 75 ? "at_risk" : "critical"
