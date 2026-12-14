import { route, readInput, readListParams } from "@/server/http/route";
import { projectKey } from "@/shared/validation";
import * as testCases from "@/modules/test-cases/service";
import * as testCasesSchemas from "@/modules/test-cases/schemas";

type P = { projectKey: string };
export const GET = route<P>(({ ctx, req, params }) =>
  testCases.listTestCases(ctx, projectKey.parse(params.projectKey), readListParams(req)),
);
export const POST = route<P>(async ({ ctx, req, params }) =>
  testCases.createTestCase(ctx, await readInput(req, testCasesSchemas.createTestCaseSchema, params)),
);
