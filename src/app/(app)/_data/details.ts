"use server"

import { getRequirement } from "@/modules/requirements/queries"
import { getTestCase } from "@/modules/test-cases/queries"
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