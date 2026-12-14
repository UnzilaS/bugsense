import type { Metadata } from "next"
import { Suspense } from "react"
import { DashboardSkeleton } from "@/components/patterns/detail-skeleton"
import { getOrgDashboard, getProjectAnalytics } from "@/modules/analytics/queries"
import { listActivity } from "@/modules/activity/queries"
import { loadRequirements, loadTestPlans } from "../_data/map"
import { connection } from "next/server"
import { DashboardView, type DashboardData } from "./view"

export const metadata: Metadata = { title: "Dashboard" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  const org = await getOrgDashboard()
  const active = org.projects.filter((p) => p.status === "ACTIVE")
  const [analytics, activity, plans, requirements] = await Promise.all([
    Promise.all(active.map(async (p) => ({ key: p.key, a: await getProjectAnalytics(p.key, 30) }))),
    listActivity({ limit: 12 }),
    loadTestPlans(undefined, { limit: 20, filters: { status: "ACTIVE" } }),
    loadRequirements(undefined, { limit: 200 }),
  ])
  const data: DashboardData = JSON.parse(
    JSON.stringify({
      totals: org.totals,
      projects: active.map((p) => ({ key: p.key, name: p.name, color: p.color, testCases: p.testCases, openDefects: p.openDefects, passRate: p.passRate, coverage: p.requirementCoverage })),
      perProject: analytics.map(({ key, a }) => ({
        key,
        summary: a.summary,
        trend: a.executionTrend.map((t) => ({ day: t.day, passed: t.passed, failed: t.failed, blocked: t.blocked })),
        defectTrend: a.defectTrend,
        severity: a.openDefectsBySeverity,
      })),
      activity: activity.items.map((x) => ({ id: x.id, actor: x.actor, summary: x.summary, action: x.action, entityType: x.entityType, entityId: x.entityId, entityKey: x.entityKey, project: x.project?.key ?? null, at: x.createdAt })),
      plans: plans.map((p) => ({ key: p.key, name: p.name, project: p.project, passed: p.passed, failed: p.failed, blocked: p.blocked, untested: p.untested, total: p.total, latestRunId: p.latestRunId ?? null, end: p.end })),
      uncovered: requirements.filter((r) => r.coverage === 0 && (r.status === "approved" || r.status === "implemented")).map((r) => ({ key: r.key, title: r.title, project: r.project })),
      coverage: {
        covered: requirements.filter((r) => r.coverage === 100).length,
        partial: requirements.filter((r) => r.coverage > 0 && r.coverage < 100).length,
        none: requirements.filter((r) => r.coverage === 0).length,
        byProject: Object.fromEntries(active.map((p) => [p.key, { covered: requirements.filter((r) => r.project === p.key && r.coverage === 100).length, partial: requirements.filter((r) => r.project === p.key && r.coverage > 0 && r.coverage < 100).length, none: requirements.filter((r) => r.project === p.key && r.coverage === 0).length }])),
      },
    })
  )
  return <DashboardView data={data} />
}

export default function Page() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Data />
    </Suspense>
  )
}
