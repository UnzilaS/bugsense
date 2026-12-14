import type { Metadata } from "next"
import { Suspense } from "react"
import { CardGridSkeleton } from "@/components/patterns/detail-skeleton"
import { loadGenerations } from "../../_data/map"
import { connection } from "next/server"
import { AiSavedView } from "./view"

export const metadata: Metadata = { title: "Saved AI results" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  return <AiSavedView initial={await loadGenerations({ saved: "true" })} />
}

export default function Page() {
  return (
    <Suspense fallback={<CardGridSkeleton title="Saved AI results" />}>
      <Data />
    </Suspense>
  )
}
