import "server-only"
import { listProjects } from "@/modules/projects/queries"
import type { Project } from "./types"

type ProjectDto = Awaited<ReturnType<typeof listProjects>>["items"][number]

export function toProject(p: ProjectDto): Project {
  return {
    key: p.key,
    name: p.name,
    description: p.description ?? "",
    lead: p.lead?.id ?? "",
    color: p.color ?? "#8B7CFF",
    passRate: p.passRate ?? 0,
    coverage: p.coverage ?? 0,
    openDefects: p.openDefects,
    cases: p.cases,
    requirements: p.requirements,
    members: p.members.flatMap((m) => (m ? [m.id] : [])),
    health: p.health,
    release: p.currentRelease ?? "—",
    updatedAt: String(p.updatedAt),
    starred: p.starred,
  }
}

export async function loadProjects() {
  const page = await listProjects({ limit: 200, filters: { status: "ACTIVE" } })
  return page.items.map(toProject)
}
