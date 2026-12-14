import type { Metadata } from "next"
import { TestExecutionView } from "./view"

export const metadata: Metadata = { title: "Test execution" }

export default function Page() {
  return <TestExecutionView />
}
