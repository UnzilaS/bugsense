import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { loadTestPlans } from "../_data/map"
import { TestPlansView } from "./view"

export const metadata: Metadata = { title: "Test plans" }

async function Data() {
  return <TestPlansView initial={await loadTestPlans()} />
}

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton title="Test plans" />}>
      <Data />
    </Suspense>
  )
}