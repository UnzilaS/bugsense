import { route, readInput } from "@/server/http/route";
import * as requirements from "@/modules/requirements/service";
import * as requirementsSchemas from "@/modules/requirements/schemas";

type P = { projectKey: string; key: string };
export const GET = route<P>(({ ctx, params }) => {
  const d = requirementsSchemas.requirementRefSchema.parse(params);
  return requirements.getRequirement(ctx, d.projectKey, d.key);
});
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  requirements.updateRequirement(ctx, await readInput(req, requirementsSchemas.updateRequirementSchema, params)),
);
export const DELETE = route<P>(({ ctx, params }) => {
  const d = requirementsSchemas.requirementRefSchema.parse(params);
  return requirements.deleteRequirement(ctx, d.projectKey, d.key);
});
