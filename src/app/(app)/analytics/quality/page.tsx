import type { Metadata } from "next"
import { Suspense } from "react"
import { DashboardSkeleton } from "@/components/patterns/detail-skeleton"
import { loadAnalytics } from "../_lib/load"
import { connection } from "next/server"
import { QualityAnalyticsView } from "./view"

export const metadata: Metadata = { title: "Quality analytics" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  return <QualityAnalyticsView data={await loadAnalytics()} />
}

export default function Page() {
  return (
    <Suspense fallback={<DashboardSkeleton title="Quality analytics" />}>
      <Data />
    </Suspense>
  )
}
