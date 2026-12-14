import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { loadRequirements } from "../_data/map"
import { RequirementsView } from "./view"

export const metadata: Metadata = { title: "Requirements" }

async function Data() {
  return <RequirementsView initial={await loadRequirements()} />
}

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton title="Requirements" stats={false} />}>
      <Data />
    </Suspense>
  )
}
