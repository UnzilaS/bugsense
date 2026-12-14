import type { Metadata } from "next"
import { Suspense } from "react"
import { DashboardSkeleton } from "@/components/patterns/detail-skeleton"
import { loadDefects } from "../../_data/map"
import { loadAnalytics } from "../_lib/load"
import { connection } from "next/server"
import { DefectAnalyticsView } from "./view"

export const metadata: Metadata = { title: "Defect analytics" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  const [data, defects] = await Promise.all([loadAnalytics(), loadDefects(undefined, { limit: 200 })])
  return (
    <DefectAnalyticsView
      data={data}
      defects={defects.map((d) => ({ key: d.key, project: d.project, title: d.title, severity: d.severity, status: d.status, module: d.module, assignee: d.assignee, ageDays: d.ageDays }))}
    />
  )
}

export default function Page() {
  return (
    <Suspense fallback={<DashboardSkeleton title="Defect analytics" />}>
      <Data />
    </Suspense>
  )
}
