import "server-only"
import { cache } from "react"
import { getOrgDashboard, getProjectAnalytics } from "@/modules/analytics/queries"

/** 90 days of per-project analytics plus the org scorecard. Pages slice the range client-side. */
export const loadAnalytics = cache(async () => {
  const org = await getOrgDashboard()
  const active = org.projects.filter((p) => p.status === "ACTIVE")
  const per = await Promise.all(active.map((p) => getProjectAnalytics(p.key, 90)))
  return JSON.parse(
    JSON.stringify({
      totals: org.totals,
      projects: active.map((p, i) => ({ key: p.key, name: p.name, color: p.color, testCases: p.testCases, openDefects: p.openDefects, passRate: p.passRate, coverage: p.requirementCoverage, analytics: per[i] })),
    })
  ) as AnalyticsData
})

export type ProjectAnalytics = {
  summary: { testCases: number; requirements: number; requirementCoverage: number; executions: number; passRate: number; openDefects: number; meanTimeToResolveHours: number | null; avgExecutionSec: number | null }
  executionTrend: { day: string; passed: number; failed: number; blocked: number; skipped: number; passRate: number }[]
  defectTrend: { day: string; opened: number; closed: number }[]
  openDefectsBySeverity: { severity: string; count: number }[]
  defectsByStatus: { status: string; count: number }[]
  openDefectsByModule: { module: string; count: number }[]
  topFailingCases: { key: string; title: string; failures: number }[]
}

export type AnalyticsData = {
  totals: { criticalOpenDefects: number; activeRuns: number }
  projects: { key: string; name: string; color: string | null; testCases: number; openDefects: number; passRate: number; coverage: number; analytics: ProjectAnalytics }[]
}
