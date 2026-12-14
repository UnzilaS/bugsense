import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { getTestRun, listTestRuns } from "@/modules/test-runs/queries"
import { AppError } from "@/core/errors"
import { acrossProjects } from "../_data/map"
import { connection } from "next/server"
import { TestExecutionView, type RunDetail, type RunOption } from "./view"

export const metadata: Metadata = { title: "Test execution" }

const json = <T,>(v: unknown) => JSON.parse(JSON.stringify(v)) as T

async function loadRun(id: string): Promise<RunDetail | null> {
  try {
    return json<RunDetail>(await getTestRun(id))
  } catch (err) {
    if (err instanceof AppError && (err.code === "NOT_FOUND" || err.code === "VALIDATION" || err.code === "FORBIDDEN")) return null
    throw err
  }
}

async function Data({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Per-request data: never prerender at build time.
  await connection()
  const sp = await searchParams
  const runParam = typeof sp.run === "string" ? sp.run : undefined
  const caseParam = typeof sp.case === "string" ? sp.case.toUpperCase() : undefined

  const open = await acrossProjects((k) => listTestRuns(k, { limit: 50, filters: { status: ["NOT_STARTED", "IN_PROGRESS"] } }))
  const options: RunOption[] = open.map(({ project, item }) => ({
    id: item.id,
    name: item.name,
    project,
    plan: item.plan?.key ?? null,
    environment: item.environment ?? null,
    status: item.status,
  }))

  let run: RunDetail | null = null
  if (runParam) run = await loadRun(runParam)
  if (!run && caseParam) {
    // Find the newest open run in the case's project that includes it.
    for (const o of options.filter((x) => x.project === caseParam.split("-")[0])) {
      const r = await loadRun(o.id)
      if (r?.executions.some((e) => e.caseKey === caseParam)) {
        run = r
        break
      }
    }
  }
  if (!run && options[0]) run = await loadRun(options[0].id)
  // A finished run opened by link still shows, read-only, in the picker.
  if (run && !options.some((o) => o.id === run.id)) {
    options.unshift({ id: run.id, name: run.name, project: run.project.key, plan: run.plan?.key ?? null, environment: run.environment, status: run.status })
  }

  return <TestExecutionView runs={options} run={run} initialCase={caseParam ?? null} />
}

export default function Page({ searchParams }: PageProps<"/test-execution">) {
  return (
    <Suspense fallback={<ListSkeleton title="Test execution" stats={false} />}>
      <Data searchParams={searchParams} />
    </Suspense>
  )
}
