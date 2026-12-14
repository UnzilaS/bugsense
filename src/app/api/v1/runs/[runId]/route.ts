import { route, readInput } from "@/server/http/route";
import * as testRuns from "@/modules/test-runs/service";
import * as testRunsSchemas from "@/modules/test-runs/schemas";

type P = { runId: string };
export const GET = route<P>(({ ctx, params }) => testRuns.getTestRun(ctx, testRunsSchemas.runRefSchema.parse(params).runId));
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  testRuns.updateTestRun(ctx, await readInput(req, testRunsSchemas.updateTestRunSchema, params)),
);
export const DELETE = route<P>(({ ctx, params }) =>
  testRuns.deleteTestRun(ctx, testRunsSchemas.runRefSchema.parse(params).runId),
);
