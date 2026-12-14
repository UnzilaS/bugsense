import type { Metadata } from "next"
import { Suspense } from "react"
import { DashboardSkeleton } from "@/components/patterns/detail-skeleton"
import { getGeneration } from "@/modules/ai/queries"
import { loadGenerations, loadRequirements } from "../../_data/map"
import type { GenerationDetail } from "../../_data/details"
import { connection } from "next/server"
import { AiStudioView } from "./view"

export const metadata: Metadata = { title: "AI Testing Studio" }

type Search = Promise<{ project?: string; gen?: string; req?: string }>

async function Data({ searchParams }: { searchParams: Search }) {
  // Per-request data: never prerender at build time.
  await connection()
  const { project, gen, req } = await searchParams
  const [requirements, recent, current] = await Promise.all([
    loadRequirements(undefined, { limit: 200 }),
    loadGenerations(),
    project && gen ? getGeneration(project, gen).then((g) => JSON.parse(JSON.stringify({ ...g, project })) as GenerationDetail).catch(() => null) : Promise.resolve(null),
  ])
  return (
    <AiStudioView
      requirements={requirements.map((r) => ({ key: r.key, title: r.title, project: r.project }))}
      recent={recent.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8)}
      initial={current}
      initialReq={req ?? null}
    />
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<DashboardSkeleton title="AI Testing Studio" />}>
      <Data searchParams={searchParams} />
    </Suspense>
  )
}
