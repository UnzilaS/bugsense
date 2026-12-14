"use server"

import { getRequirement } from "@/modules/requirements/queries"
import { getTestCase, listTestCases } from "@/modules/test-cases/queries"
import { getTestPlan } from "@/modules/test-plans/queries"
import { getExecution, getTestRun } from "@/modules/test-runs/queries"
import { getGeneration } from "@/modules/ai/queries"
import { AppError } from "@/core/errors"
import type { ActionResult } from "@/shared/types"
import { projectOf } from "./keys"

/**
 * Detail loaders the client calls on demand (side sheets, previews). Each wraps a
 * module query and returns an ActionResult instead of throwing.
 */
async function wrap<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() }
  } catch (err) {
    if (err instanceof AppError) return { ok: false, error: { code: err.code, message: err.message } }
    return { ok: false, error: { code: "INTERNAL", message: "Couldn’t load this item." } }
  }
}

export async function requirementDetail(key: string) {
  return wrap(async () => {
    const r = await getRequirement(projectOf(key), key)
    return {
      key: r.key,
      description: r.description ?? "",
      criteria: r.acceptanceCriteria,
      testCases: r.testCases.map((t) => ({ key: t.key, title: t.title, lastRun: t.lastRun?.toLowerCase() ?? null })),
      defects: r.defects.map((d) => ({ key: d.key, title: d.title, status: d.status.toLowerCase() })),
      version: r.version,
    }
  })
}

export async function testCaseDetail(key: string) {
  return wrap(async () => {
    const c = await getTestCase(projectOf(key), key)
    return {
      key: c.key,
      preconditions: c.preconditions ?? "",
      testData: c.testData ?? "",
      steps: c.steps.map((s) => ({ action: s.action, expected: s.expectedResult, testData: s.testData ?? "" })),
      requirements: c.requirements.map((r) => ({ key: r.key, title: r.title })),
      avgDurationSec: c.avgDurationSec,
      flaky: c.flaky,
      type: c.type,
      priority: c.priority,
      automation: c.automation,
      module: c.module,
      folder: c.folder,
      tags: c.tags,
      isRegression: c.isRegression,
    }
  })
}
export async function testPlanDetail(key: string) {
  return wrap(async () => {
    const p = await getTestPlan(projectOf(key), key)
    return {
      key: p.key,
      description: p.description ?? "",
      caseKeys: p.cases.map((c) => c.key),
      cases: p.cases.slice(0, 50).map((c) => ({ key: c.key, title: c.title, priority: c.priority.toLowerCase() })),
      runs: p.runs.map((r) => ({
        id: r.id,
        name: r.name,
        environment: r.environment,
        status: r.status,
        startedAt: r.startedAt ? String(r.startedAt) : null,
        counts: r.counts,
      })),
      can: p.can,
    }
  })
}

/** Case keys for a new plan's scope: every ready case, or the regression set. */
export async function scopeCaseKeys(projectKey: string, scope: "ready" | "regression" | "none") {
  return wrap(async () => {
    if (scope === "none") return [] as string[]
    const filters = scope === "ready" ? { status: "READY" } : { isRegression: "true" }
    const keys: string[] = []
    let cursor: string | undefined
    do {
      const page = await listTestCases(projectKey, { limit: 200, filters, cursor })
      keys.push(...page.items.map((c) => c.key))
      cursor = page.nextCursor ?? undefined
    } while (cursor && keys.length < 2000)
    return keys
  })
}
/** One execution for the runner: the case version's steps with any recorded results. */
export async function executionDetail(executionId: string) {
  return wrap(async () => {
    const e = await getExecution(executionId)
    return {
      id: e.id,
      status: e.status,
      notes: e.notes ?? "",
      actualResult: e.actualResult ?? "",
      durationSec: e.durationSec ?? 0,
      preconditions: e.preconditions ?? "",
      testData: e.testData ?? "",
      version: e.testCase.version,
      type: e.testCase.type,
      steps: e.steps.map((s) => ({ id: s.id, action: s.action, expected: s.expectedResult, testData: s.testData ?? "", status: s.status, actualResult: s.actualResult ?? "" })),
      defects: e.defects.map((d) => ({ key: d.key, title: d.title, status: d.status.toLowerCase() })),
      can: e.can,
    }
  })
}
export async function generationDetail(projectKey: string, generationId: string) {
  return wrap(async () => {
    const g = await getGeneration(projectKey, generationId)
    return JSON.parse(JSON.stringify({ ...g, project: projectKey })) as GenerationDetail
  })
}

export type DraftItem = {
  title: string
  preconditions?: string | null
  testData?: string | null
  type: string
  priority: string
  automation: string
  steps: { action: string; expectedResult?: string | null; testData?: string | null }[]
  tags: string[]
  rationale?: string
  acceptedKey?: string
  rejected?: boolean
}

export type GenerationDetail = {
  id: string
  project: string
  kind: string
  status: string
  title: string
  requirement: { key: string; title: string } | null
  itemsProduced: number
  itemsAccepted: number
  model: string | null
  confidence: number | null
  pinned: boolean
  saved: boolean
  tags: string[]
  error: string | null
  requestedBy: { id: string; name: string } | null
  createdAt: string
  completedAt: string | null
  input: { instructions?: string | null; count?: number | null } | null
  output: unknown
  can: Record<string, boolean>
}

export async function runReport(runId: string) {
  return wrap(async () => {
    return JSON.parse(JSON.stringify(await getTestRun(runId))) as {
      id: string
      name: string
      status: string
      environment: string | null
      buildVersion: string | null
      plan: { key: string; name: string } | null
      counts: { total: number; passed: number; failed: number; blocked: number; skipped: number; untested: number; inProgress: number }
      executions: { id: string; caseKey: string; title: string; priority: string; module: string | null; status: string; assignee: { id: string; name: string } | null; durationSec: number | null; executedAt: string | null; defects: number }[]
      startedAt: string | null
      completedAt: string | null
    }
  })
}
