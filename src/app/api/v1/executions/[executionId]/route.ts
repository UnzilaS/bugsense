import { route, readInput } from "@/server/http/route";
import * as testRuns from "@/modules/test-runs/service";
import * as testRunsSchemas from "@/modules/test-runs/schemas";

type P = { executionId: string };
export const GET = route<P>(({ ctx, params }) =>
  testRuns.getExecution(ctx, testRunsSchemas.executionRefSchema.parse(params).executionId),
);
/** Record a result: { status, actualResult?, notes?, durationSec?, steps? } */
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  testRuns.recordExecution(ctx, await readInput(req, testRunsSchemas.recordExecutionSchema, params)),
);
