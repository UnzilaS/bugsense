import type { Metadata } from "next"
import { QualityAnalyticsView } from "./view"

export const metadata: Metadata = { title: "Quality analytics" }

export default function Page() {
  return <QualityAnalyticsView />
}
