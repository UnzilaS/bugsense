"use server";

import { runAction } from "@/server/http/action";
import * as service from "./service";
import { createIntegrationSchema, integrationRefSchema, updateIntegrationSchema } from "./schemas";

export async function createIntegrationAction(input: unknown) {
  return runAction(createIntegrationSchema, input, service.createIntegration);
}
export async function updateIntegrationAction(input: unknown) {
  return runAction(updateIntegrationSchema, input, service.updateIntegration);
}
export async function deleteIntegrationAction(input: unknown) {
  return runAction(integrationRefSchema, input, (ctx, d) => service.deleteIntegration(ctx, d.integrationId));
}
