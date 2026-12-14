import { route, readInput } from "@/server/http/route";
import * as testRuns from "@/modules/test-runs/service";
import * as testRunsSchemas from "@/modules/test-runs/schemas";

type P = { runId: string };
export const POST = route<P>(async ({ ctx, req, params }) =>
  testRuns.assignExecutions(ctx, await readInput(req, testRunsSchemas.assignExecutionsSchema, params)),
);
