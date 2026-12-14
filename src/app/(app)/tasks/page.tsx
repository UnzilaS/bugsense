import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { getMyTasks } from "@/modules/tasks/queries"
import { connection } from "next/server"
import { TasksView, type MyTask } from "./view"

export const metadata: Metadata = { title: "My tasks" }

/** The backend's hrefs follow its own route plan; map each task to this app's pages. */
function hrefFor(t: Awaited<ReturnType<typeof getMyTasks>>["items"][number]) {
  if (t.kind === "defect") return `/defects/${t.id}`
  if (t.kind === "ai_review") return `/ai/studio?project=${t.projectKey}&gen=${t.id}`
  const run = /\/runs\/([^/]+)\//.exec(t.href)?.[1]
  const caseKey = /^Execute ([A-Z0-9]+-[A-Z]+-\d+)/.exec(t.title)?.[1]
  return `/test-execution?${run ? `run=${run}` : ""}${caseKey ? `&case=${caseKey}` : ""}`
}

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  const { items } = await getMyTasks()
  const tasks: MyTask[] = items.map((t) => ({
    id: `${t.kind}:${t.id}`,
    kind: t.kind,
    title: t.title,
    project: t.projectKey,
    priority: t.priority.toLowerCase() as MyTask["priority"],
    status: t.status.toLowerCase(),
    href: hrefFor(t),
  }))
  return <TasksView tasks={tasks} />
}

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton title="My tasks" />}>
      <Data />
    </Suspense>
  )
}
