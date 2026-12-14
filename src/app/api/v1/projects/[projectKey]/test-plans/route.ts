import { route, readInput, readListParams } from "@/server/http/route";
import { projectKey } from "@/shared/validation";
import * as testPlans from "@/modules/test-plans/service";
import * as testPlansSchemas from "@/modules/test-plans/schemas";

type P = { projectKey: string };
export const GET = route<P>(({ ctx, req, params }) =>
  testPlans.listTestPlans(ctx, projectKey.parse(params.projectKey), readListParams(req)),
);
export const POST = route<P>(async ({ ctx, req, params }) =>
  testPlans.createTestPlan(ctx, await readInput(req, testPlansSchemas.createTestPlanSchema, params)),
);
