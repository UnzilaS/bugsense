import type { Metadata } from "next"
import { TestCasesView } from "./view"

export const metadata: Metadata = { title: "Test Cases" }

export default function Page() {
  return <TestCasesView />
}
