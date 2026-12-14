import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { loadDefects } from "../_data/map"
import { DefectsView } from "./view"

export const metadata: Metadata = { title: "Defects" }

async function Data() {
  return <DefectsView initial={await loadDefects()} />
}

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton title="Defects" />}>
      <Data />
    </Suspense>
  )
}