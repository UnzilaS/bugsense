import type { Metadata } from "next"
import { RequirementsView } from "./view"

export const metadata: Metadata = { title: "Requirements" }

export default function Page() {
  return <RequirementsView />
}
