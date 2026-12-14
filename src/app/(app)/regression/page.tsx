import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { listSuites } from "@/modules/regression/queries"
import { acrossProjects, lower } from "../_data/map"
import type { RegressionSuite } from "../_data/types"
import { connection } from "next/server"
import { RegressionView } from "./view"

export const metadata: Metadata = { title: "Regression testing" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  const rows = await acrossProjects((k) => listSuites(k, { limit: 200 }))
  const suites: RegressionSuite[] = rows.map(({ project, item: s }) => ({
    id: s.id,
    name: s.name,
    project,
    kind: lower(s.kind),
    cases: s.caseCount,
    lastRun: s.lastRunAt ? String(s.lastRunAt) : "",
    passRate: s.passRate ?? 0,
    avgDuration: "",
    owner: s.owner?.id ?? "",
    trend: s.trend,
    status: s.status as RegressionSuite["status"],
  }))
  return <RegressionView initial={suites} />
}

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton title="Regression testing" />}>
      <Data />
    </Suspense>
  )
}
