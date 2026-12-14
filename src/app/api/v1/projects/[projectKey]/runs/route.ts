import { route, readInput, readListParams } from "@/server/http/route";
import { projectKey } from "@/shared/validation";
import * as testRuns from "@/modules/test-runs/service";
import * as testRunsSchemas from "@/modules/test-runs/schemas";

type P = { projectKey: string };
export const GET = route<P>(({ ctx, req, params }) =>
  testRuns.listTestRuns(ctx, projectKey.parse(params.projectKey), readListParams(req)),
);
/** Start a run from { planKey } or { regressionSuiteId }. */
export const POST = route<P>(async ({ ctx, req, params }) =>
  testRuns.createTestRun(ctx, await readInput(req, testRunsSchemas.createTestRunSchema, params)),
);
