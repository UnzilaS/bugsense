"use server";

import { runAction } from "@/server/http/action";
import * as service from "./service";
import { createTestPlanSchema, planCasesSchema, testPlanRefSchema, updateTestPlanSchema } from "./schemas";

export async function createTestPlanAction(input: unknown) {
  return runAction(createTestPlanSchema, input, service.createTestPlan);
}
export async function updateTestPlanAction(input: unknown) {
  return runAction(updateTestPlanSchema, input, service.updateTestPlan);
}
export async function deleteTestPlanAction(input: unknown) {
  return runAction(testPlanRefSchema, input, (ctx, d) => service.deleteTestPlan(ctx, d.projectKey, d.key));
}
export async function addPlanCasesAction(input: unknown) {
  return runAction(planCasesSchema, input, service.addPlanCases);
}
export async function removePlanCasesAction(input: unknown) {
  return runAction(planCasesSchema, input, service.removePlanCases);
}
