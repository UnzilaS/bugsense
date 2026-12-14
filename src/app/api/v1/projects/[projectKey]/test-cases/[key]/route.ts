import { route, readInput } from "@/server/http/route";
import * as testCases from "@/modules/test-cases/service";
import * as testCasesSchemas from "@/modules/test-cases/schemas";

type P = { projectKey: string; key: string };
export const GET = route<P>(({ ctx, params }) => {
  const d = testCasesSchemas.testCaseRefSchema.parse(params);
  return testCases.getTestCase(ctx, d.projectKey, d.key);
});
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  testCases.updateTestCase(ctx, await readInput(req, testCasesSchemas.updateTestCaseSchema, params)),
);
export const DELETE = route<P>(({ ctx, params }) => {
  const d = testCasesSchemas.testCaseRefSchema.parse(params);
  return testCases.deleteTestCase(ctx, d.projectKey, d.key);
});
