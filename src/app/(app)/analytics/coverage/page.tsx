import type { Metadata } from "next"
import { Suspense } from "react"
import { DashboardSkeleton } from "@/components/patterns/detail-skeleton"
import { loadRequirements, loadTestCases } from "../../_data/map"
import { connection } from "next/server"
import { CoverageAnalyticsView } from "./view"

export const metadata: Metadata = { title: "Coverage analytics" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  const [requirements, cases] = await Promise.all([loadRequirements(undefined, { limit: 200 }), loadTestCases(undefined, { limit: 200 })])
  return (
    <CoverageAnalyticsView
      requirements={requirements.filter((r) => r.status !== "deprecated").map((r) => ({ key: r.key, project: r.project, title: r.title, priority: r.priority, coverage: r.coverage, linkedCases: r.linkedCases, status: r.status }))}
      cases={cases.filter((c) => c.status !== "deprecated").map((c) => ({ project: c.project, module: c.module, type: c.type, automation: c.automation }))}
    />
  )
}

export default function Page() {
  return (
    <Suspense fallback={<DashboardSkeleton title="Coverage analytics" />}>
      <Data />
    </Suspense>
  )
}
