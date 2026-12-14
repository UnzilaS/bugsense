import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { loadDefects } from "../_data/map"
import { connection } from "next/server"
import { DefectsView } from "./view"

export const metadata: Metadata = { title: "Defects" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  return <DefectsView initial={await loadDefects()} />
}

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton title="Defects" />}>
      <Data />
    </Suspense>
  )
}