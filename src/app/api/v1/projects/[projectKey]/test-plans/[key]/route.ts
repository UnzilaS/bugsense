import { route, readInput } from "@/server/http/route";
import * as testPlans from "@/modules/test-plans/service";
import * as testPlansSchemas from "@/modules/test-plans/schemas";

type P = { projectKey: string; key: string };
export const GET = route<P>(({ ctx, params }) => {
  const d = testPlansSchemas.testPlanRefSchema.parse(params);
  return testPlans.getTestPlan(ctx, d.projectKey, d.key);
});
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  testPlans.updateTestPlan(ctx, await readInput(req, testPlansSchemas.updateTestPlanSchema, params)),
);
export const DELETE = route<P>(({ ctx, params }) => {
  const d = testPlansSchemas.testPlanRefSchema.parse(params);
  return testPlans.deleteTestPlan(ctx, d.projectKey, d.key);
});
