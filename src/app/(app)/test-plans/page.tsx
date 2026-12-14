import type { Metadata } from "next"
import { TestPlansView } from "./view"

export const metadata: Metadata = { title: "Test plans" }

export default function Page() {
  return <TestPlansView />
}
