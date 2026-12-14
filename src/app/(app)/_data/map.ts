import "server-only"
import { listProjects } from "@/modules/projects/queries"
import { listRequirements } from "@/modules/requirements/queries"
import { listTestCases } from "@/modules/test-cases/queries"
import { listDefects } from "@/modules/defects/queries"
import { listTestPlans } from "@/modules/test-plans/queries"
import { listGenerations } from "@/modules/ai/queries"
import type { ListParams } from "@/shared/types"
import type { Defect, Requirement, RunStatus, TestCase, TestPlan } from "./types"

import { lower } from "./keys"
export { lower, projectOf } from "./keys"
const iso = (d: unknown) => (d ? String(d) : "")

/** Run a per-project list for every project the user can see, and merge the items. */
export async function acrossProjects<T>(fn: (projectKey: string) => Promise<{ items: T[] }>, only?: string): Promise<{ project: string; item: T }[]> {
  const keys = only ? [only] : (await listProjects({ limit: 200, filters: { status: "ACTIVE" } })).items.map((p) => p.key)
  const pages = await Promise.all(keys.map(async (k) => ({ k, page: await fn(k) })))
  return pages.flatMap(({ k, page }) => page.items.map((item) => ({ project: k, item })))
}

// ------------------------------------------------------------------ requirements
type RequirementDto = Awaited<ReturnType<typeof listRequirements>>["items"][number]
export function toRequirement(project: string, r: RequirementDto): Requirement {
  return {
    key: r.key,
    project,
    title: r.title,
    type: lower(r.type),
    priority: lower(r.priority),
    status: lower(r.status),
    coverage: r.coverage,
    linkedCases: r.linkedCases,
    owner: r.owner?.id ?? "",
    module: r.module ?? "",
    updatedAt: iso(r.updatedAt),
    aiQuality: r.aiQualityScore ?? 0,
    criteria: [],
    criteriaCount: r.criteriaCount,
  }
}
export const loadRequirements = async (project?: string, params: ListParams = { limit: 200 }) =>
  (await acrossProjects((k) => listRequirements(k, params), project)).map(({ project, item }) => toRequirement(project, item))

// ------------------------------------------------------------------ test cases
type TestCaseDto = Awaited<ReturnType<typeof listTestCases>>["items"][number]
export function toTestCase(project: string, c: TestCaseDto): TestCase {
  return {
    key: c.key,
    project,
    title: c.title,
    type: lower(c.type),
    priority: lower(c.priority),
    automation: lower(c.automation),
    status: lower(c.status),
    module: c.module ?? "",
    folder: c.folder ?? "",
    owner: c.owner?.id ?? "",
    lastRun: c.lastRun ? lower<RunStatus>(c.lastRun) : "untested",
    lastRunAt: iso(c.lastRunAt ?? c.updatedAt),
    requirement: c.requirementKeys[0] ?? "",
    source: lower(c.source),
    tags: c.tags,
    steps: [],
    preconditions: "",
    flaky: false,
    version: c.version,
    avgDuration: 0,
    isRegression: c.isRegression,
    needsReview: c.needsReview,
  }
}
export const loadTestCases = async (project?: string, params: ListParams = { limit: 200 }) =>
  (await acrossProjects((k) => listTestCases(k, params), project)).map(({ project, item }) => toTestCase(project, item))

// ------------------------------------------------------------------ defects
type DefectDto = Awaited<ReturnType<typeof listDefects>>["items"][number]
export function toDefect(project: string, d: DefectDto): Defect {
  return {
    key: d.key,
    project,
    title: d.title,
    severity: lower(d.severity),
    priority: lower(d.priority),
    status: lower(d.status),
    assignee: d.assignee?.id ?? "",
    reporter: d.reporter?.id ?? "",
    module: d.module ?? "",
    environment: d.environment ?? "",
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
    linkedCase: d.linkedCaseKey ?? undefined,
    ageDays: d.ageDays,
    aiDuplicateOf: d.duplicateOfKey ?? undefined,
    description: "",
    steps: [],
    expected: "",
    actual: "",
    labels: d.labels,
    comments: d.comments,
  }
}
export const loadDefects = async (project?: string, params: ListParams = { limit: 200 }) =>
  (await acrossProjects((k) => listDefects(k, params), project)).map(({ project, item }) => toDefect(project, item))

// ------------------------------------------------------------------ test plans
type TestPlanDto = Awaited<ReturnType<typeof listTestPlans>>["items"][number]
export function toTestPlan(project: string, p: TestPlanDto): TestPlan {
  const r = p.latestRun
  return {
    key: p.key,
    project,
    name: p.name,
    release: p.release ?? "",
    status: lower(p.status),
    owner: p.owner?.id ?? "",
    start: iso(p.startDate),
    end: iso(p.endDate),
    total: r?.total ?? p.caseCount,
    passed: r?.passed ?? 0,
    failed: r?.failed ?? 0,
    blocked: r?.blocked ?? 0,
    untested: r ? r.untested + r.skipped : p.caseCount,
    environments: p.environments,
    caseCount: p.caseCount,
    latestRunId: r?.runId ?? null,
  }
}
export const loadTestPlans = async (project?: string, params: ListParams = { limit: 200 }) =>
  (await acrossProjects((k) => listTestPlans(k, params), project)).map(({ project, item }) => toTestPlan(project, item))

// ------------------------------------------------------------------ AI generations
export async function loadGenerations(filters?: Record<string, string>) {
  const rows = await acrossProjects((k) => listGenerations(k, { limit: 200, filters }))
  return rows.map(({ project, item: g }) => ({
    id: g.id,
    project,
    kind: lower(g.kind),
    status: lower(g.status),
    title: g.title,
    requirement: g.requirement?.key ?? null,
    produced: g.itemsProduced,
    accepted: g.itemsAccepted,
    model: g.model,
    confidence: g.confidence,
    pinned: g.pinned,
    saved: g.saved,
    tags: g.tags,
    error: g.error,
    by: g.requestedBy?.id ?? "",
    at: new Date(g.savedAt && filters?.saved ? g.savedAt : g.createdAt).toISOString(),
  }))
}
