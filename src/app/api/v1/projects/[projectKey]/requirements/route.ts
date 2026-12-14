import { route, readInput, readListParams } from "@/server/http/route";
import { projectKey } from "@/shared/validation";
import * as requirements from "@/modules/requirements/service";
import * as requirementsSchemas from "@/modules/requirements/schemas";

type P = { projectKey: string };
export const GET = route<P>(({ ctx, req, params }) =>
  requirements.listRequirements(ctx, projectKey.parse(params.projectKey), readListParams(req)),
);
export const POST = route<P>(async ({ ctx, req, params }) =>
  requirements.createRequirement(ctx, await readInput(req, requirementsSchemas.createRequirementSchema, params)),
);
