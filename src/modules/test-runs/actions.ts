"use server";

import { runAction } from "@/server/http/action";
import * as service from "./service";
import {
  assignExecutionsSchema,
  createTestRunSchema,
  recordExecutionSchema,
  runRefSchema,
  updateTestRunSchema,
} from "./schemas";

export async function createTestRunAction(input: unknown) {
  return runAction(createTestRunSchema, input, service.createTestRun);
}
export async function updateTestRunAction(input: unknown) {
  return runAction(updateTestRunSchema, input, service.updateTestRun);
}
export async function deleteTestRunAction(input: unknown) {
  return runAction(runRefSchema, input, (ctx, d) => service.deleteTestRun(ctx, d.runId));
}
export async function assignExecutionsAction(input: unknown) {
  return runAction(assignExecutionsSchema, input, service.assignExecutions);
}
export async function recordExecutionAction(input: unknown) {
  return runAction(recordExecutionSchema, input, service.recordExecution);
}
