import type { Metadata } from "next"
import { Suspense } from "react"
import { DashboardSkeleton } from "@/components/patterns/detail-skeleton"
import { loadAnalytics } from "../_lib/load"
import { QualityAnalyticsView } from "./view"

export const metadata: Metadata = { title: "Quality analytics" }

async function Data() {
  return <QualityAnalyticsView data={await loadAnalytics()} />
}

export default function Page() {
  return (
    <Suspense fallback={<DashboardSkeleton title="Quality analytics" />}>
      <Data />
    </Suspense>
  )
}
