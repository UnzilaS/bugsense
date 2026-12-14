"use server";

import { runAction } from "@/server/http/action";
import * as service from "./service";
import {
  createRequirementSchema,
  linkTestCasesSchema,
  requirementRefSchema,
  updateRequirementSchema,
} from "./schemas";

export async function createRequirementAction(input: unknown) {
  return runAction(createRequirementSchema, input, service.createRequirement);
}
export async function updateRequirementAction(input: unknown) {
  return runAction(updateRequirementSchema, input, service.updateRequirement);
}
export async function deleteRequirementAction(input: unknown) {
  return runAction(requirementRefSchema, input, (ctx, d) => service.deleteRequirement(ctx, d.projectKey, d.key));
}
export async function linkTestCasesAction(input: unknown) {
  return runAction(linkTestCasesSchema, input, (ctx, d) => service.linkTestCases(ctx, d));
}
export async function unlinkTestCasesAction(input: unknown) {
  return runAction(linkTestCasesSchema, input, (ctx, d) => service.linkTestCases(ctx, d, true));
}
