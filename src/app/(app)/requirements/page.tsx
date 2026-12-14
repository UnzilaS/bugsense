import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { loadRequirements } from "../_data/map"
import { connection } from "next/server"
import { RequirementsView } from "./view"

export const metadata: Metadata = { title: "Requirements" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  return <RequirementsView initial={await loadRequirements()} />
}

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton title="Requirements" stats={false} />}>
      <Data />
    </Suspense>
  )
}
