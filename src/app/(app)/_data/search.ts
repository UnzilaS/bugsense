"use server"

import { listProjects } from "@/modules/projects/queries"
import { listTestCases } from "@/modules/test-cases/queries"
import { listDefects } from "@/modules/defects/queries"
import { listRequirements } from "@/modules/requirements/queries"
import type { ActionResult } from "@/shared/types"

export type SearchHit = { type: "testcase" | "defect" | "requirement"; key: string; title: string; href: string }

/** Command palette search: fans out over the projects the user can see. */
export async function searchWorkspace(q: string): Promise<ActionResult<SearchHit[]>> {
  const query = q.trim().slice(0, 100)
  if (query.length < 2) return { ok: true, data: [] }
  try {
    const projects = await listProjects({ limit: 200 })
    const params = { q: query, limit: 5 }
    const per = await Promise.all(
      projects.items.map(async (p) => {
        const [tc, df, rq] = await Promise.all([
          listTestCases(p.key, params).catch(() => null),
          listDefects(p.key, params).catch(() => null),
          listRequirements(p.key, params).catch(() => null),
        ])
        return [
          ...(tc?.items ?? []).map((x) => ({ type: "testcase" as const, key: x.key, title: x.title, href: `/test-cases/${x.key}` })),
          ...(df?.items ?? []).map((x) => ({ type: "defect" as const, key: x.key, title: x.title, href: `/defects/${x.key}` })),
          ...(rq?.items ?? []).map((x) => ({ type: "requirement" as const, key: x.key, title: x.title, href: `/requirements?open=${x.key}` })),
        ]
      })
    )
    return { ok: true, data: per.flat() }
  } catch {
    return { ok: false, error: { code: "INTERNAL", message: "Search is unavailable right now." } }
  }
}
