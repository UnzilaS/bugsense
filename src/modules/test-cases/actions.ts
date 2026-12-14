"use server";

import { runAction } from "@/server/http/action";
import * as service from "./service";
import { createTestCaseSchema, testCaseRefSchema, updateTestCaseSchema } from "./schemas";

export async function createTestCaseAction(input: unknown) {
  return runAction(createTestCaseSchema, input, service.createTestCase);
}
export async function updateTestCaseAction(input: unknown) {
  return runAction(updateTestCaseSchema, input, service.updateTestCase);
}
export async function deleteTestCaseAction(input: unknown) {
  return runAction(testCaseRefSchema, input, (ctx, d) => service.deleteTestCase(ctx, d.projectKey, d.key));
}
