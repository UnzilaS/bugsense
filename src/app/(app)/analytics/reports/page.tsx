import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { listTestRuns } from "@/modules/test-runs/queries"
import { acrossProjects } from "../../_data/map"
import { connection } from "next/server"
import { ExecutionReportsView, type RunRow } from "./view"

export const metadata: Metadata = { title: "Execution reports" }

type Search = Promise<{ open?: string }>

async function Data({ searchParams }: { searchParams: Search }) {
  // Per-request data: never prerender at build time.
  await connection()
  const [{ open }, rows] = await Promise.all([searchParams, acrossProjects((k) => listTestRuns(k, { limit: 100 }))])
  const runs: RunRow[] = rows.map(({ project, item: r }) => ({
    id: r.id,
    name: r.name,
    project,
    source: r.plan ? r.plan.name : r.regressionSuite ? r.regressionSuite.name : "Ad hoc",
    sourceKind: r.plan ? "plan" : r.regressionSuite ? "suite" : "adhoc",
    environment: r.environment ?? "",
    build: r.buildVersion ?? "",
    status: r.status.toLowerCase(),
    counts: r.counts,
    at: new Date(r.completedAt ?? r.startedAt ?? r.createdAt).toISOString(),
  }))
  return <ExecutionReportsView runs={runs} openId={open ?? null} />
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<ListSkeleton title="Execution reports" />}>
      <Data searchParams={searchParams} />
    </Suspense>
  )
}
