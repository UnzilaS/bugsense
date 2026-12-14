import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/patterns/detail-skeleton"
import { getProject } from "@/modules/projects/queries"
import { getProjectAnalytics } from "@/modules/analytics/queries"
import { AppError } from "@/core/errors"
import { loadDefects, loadRequirements, loadTestCases, loadTestPlans, lower } from "../../_data/map"
import { ProjectDetailView, type ProjectDetail } from "./view"

export const metadata: Metadata = { title: "Project" }

async function load(key: string): Promise<ProjectDetail | null> {
  let p
  try {
    p = await getProject(key)
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") return null
    throw err
  }
  const [analytics, requirements, cases, defects, plans] = await Promise.all([
    getProjectAnalytics(p.key, 14),
    loadRequirements(p.key, { limit: 50 }),
    loadTestCases(p.key, { limit: 15 }),
    loadDefects(p.key, { limit: 50, filters: { open: "true" } }),
    loadTestPlans(p.key, { limit: 10, filters: { status: ["ACTIVE", "DRAFT"] } }),
  ])
  const criticalOpen = analytics.openDefectsBySeverity.filter((s) => s.severity === "CRITICAL" || s.severity === "BLOCKER").reduce((a, s) => a + s.count, 0)
  return {
    key: p.key,
    name: p.name,
    description: p.description ?? "",
    color: p.color ?? "#8B7CFF",
    status: lower(p.status),
    release: p.currentRelease ?? "",
    lead: p.lead?.id ?? null,
    starred: p.starred,
    createdAt: String(p.createdAt),
    health: p.stats.health,
    passRate: p.stats.passRate,
    coverage: p.stats.coverage,
    cases: p.stats.cases,
    requirements: p.stats.requirements,
    openDefects: p.stats.openDefects,
    criticalOpen,
    members: p.members.map((m) => ({ id: m.user.id, role: m.role })),
    can: p.can,
    trend: analytics.executionTrend.map((d) => ({ label: new Date(d.day).toLocaleDateString("en-US", { month: "short", day: "numeric" }), passed: d.passed, failed: d.failed })),
    requirementList: requirements,
    caseList: cases,
    caseTotal: p.stats.cases,
    defectList: defects,
    planList: plans,
  }
}

async function Detail({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  const data = await load(key.toUpperCase())
  if (!data) notFound()
  return <ProjectDetailView p={data} />
}

export default function Page({ params }: PageProps<"/projects/[key]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  )
}
