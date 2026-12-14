import type { Metadata } from "next"
import { DefectAnalyticsView } from "./view"

export const metadata: Metadata = { title: "Defect analytics" }

export default function Page() {
  return <DefectAnalyticsView />
}
