import { route, readInput } from "@/server/http/route";
import * as testPlans from "@/modules/test-plans/service";
import * as testPlansSchemas from "@/modules/test-plans/schemas";

type P = { projectKey: string; key: string };
export const POST = route<P>(async ({ ctx, req, params }) =>
  testPlans.addPlanCases(ctx, await readInput(req, testPlansSchemas.planCasesSchema, params)),
);
export const DELETE = route<P>(async ({ ctx, req, params }) =>
  testPlans.removePlanCases(ctx, await readInput(req, testPlansSchemas.planCasesSchema, params)),
);
