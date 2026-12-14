import type { Metadata } from "next"
import { Suspense } from "react"
import { CardGridSkeleton } from "@/components/patterns/detail-skeleton"
import { loadGenerations } from "../../_data/map"
import { AiSavedView } from "./view"

export const metadata: Metadata = { title: "Saved AI results" }

async function Data() {
  return <AiSavedView initial={await loadGenerations({ saved: "true" })} />
}

export default function Page() {
  return (
    <Suspense fallback={<CardGridSkeleton title="Saved AI results" />}>
      <Data />
    </Suspense>
  )
}
