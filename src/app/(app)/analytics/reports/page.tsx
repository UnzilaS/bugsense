import type { Metadata } from "next"
import { ExecutionReportsView } from "./view"

export const metadata: Metadata = { title: "Execution reports" }

export default function Page() {
  return <ExecutionReportsView />
}
