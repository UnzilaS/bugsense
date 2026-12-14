import type { Metadata } from "next"
import { CoverageAnalyticsView } from "./view"

export const metadata: Metadata = { title: "Coverage analytics" }

export default function Page() {
  return <CoverageAnalyticsView />
}
