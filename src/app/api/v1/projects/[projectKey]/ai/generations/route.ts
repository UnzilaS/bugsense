import { route, readInput, readListParams } from "@/server/http/route";
import { projectKey } from "@/shared/validation";
import * as ai from "@/modules/ai/service";
import * as aiSchemas from "@/modules/ai/schemas";

type P = { projectKey: string };
export const GET = route<P>(({ ctx, req, params }) =>
  ai.listGenerations(ctx, projectKey.parse(params.projectKey), readListParams(req)),
);
/** Queue an AI task (test cases, edge cases, defect draft, ...). */
export const POST = route<P>(async ({ ctx, req, params }) =>
  ai.requestGeneration(ctx, await readInput(req, aiSchemas.requestGenerationSchema, params)),
);
