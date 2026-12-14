"use server";

import { runAction } from "@/server/http/action";
import * as service from "./service";
import { createSuiteSchema, suiteCasesSchema, suiteRefSchema, updateSuiteSchema } from "./schemas";

export async function createSuiteAction(input: unknown) {
  return runAction(createSuiteSchema, input, service.createSuite);
}
export async function updateSuiteAction(input: unknown) {
  return runAction(updateSuiteSchema, input, service.updateSuite);
}
export async function refreshSuiteAction(input: unknown) {
  return runAction(suiteRefSchema, input, (ctx, d) => service.refreshSuite(ctx, d.projectKey, d.suiteId));
}
export async function deleteSuiteAction(input: unknown) {
  return runAction(suiteRefSchema, input, (ctx, d) => service.deleteSuite(ctx, d.projectKey, d.suiteId));
}
export async function addSuiteCasesAction(input: unknown) {
  return runAction(suiteCasesSchema, input, service.addSuiteCases);
}
export async function removeSuiteCasesAction(input: unknown) {
  return runAction(suiteCasesSchema, input, service.removeSuiteCases);
}
