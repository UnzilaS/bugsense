import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { loadTestPlans } from "../_data/map"
import { connection } from "next/server"
import { TestPlansView } from "./view"

export const metadata: Metadata = { title: "Test plans" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  return <TestPlansView initial={await loadTestPlans()} />
}

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton title="Test plans" />}>
      <Data />
    </Suspense>
  )
}