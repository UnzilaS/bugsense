import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { getUsageSummary } from "@/modules/ai/queries"
import { loadGenerations } from "../../_data/map"
import { connection } from "next/server"
import { AiHistoryView } from "./view"

export const metadata: Metadata = { title: "AI generation history" }

async function Data({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  // Per-request data: never prerender at build time.
  await connection()
  const [{ open }, rows, usage] = await Promise.all([
    searchParams,
    loadGenerations(),
    // Usage totals are only for people who can see AI spend.
    getUsageSummary().catch(() => null),
  ])
  return <AiHistoryView initial={rows} tokens={usage ? usage.inputTokens + usage.outputTokens : null} openId={open ?? null} />
}

export default function Page({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  return (
    <Suspense fallback={<ListSkeleton title="Generation history" />}>
      <Data searchParams={searchParams} />
    </Suspense>
  )
}
