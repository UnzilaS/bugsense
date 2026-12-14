import { route, readInput } from "@/server/http/route";
import * as requirements from "@/modules/requirements/service";
import * as requirementsSchemas from "@/modules/requirements/schemas";

type P = { projectKey: string; key: string };
/** Link test cases: { testCaseKeys: [...] } */
export const POST = route<P>(async ({ ctx, req, params }) =>
  requirements.linkTestCases(ctx, await readInput(req, requirementsSchemas.linkTestCasesSchema, params)),
);
/** Unlink test cases: { testCaseKeys: [...] } */
export const DELETE = route<P>(async ({ ctx, req, params }) =>
  requirements.linkTestCases(ctx, await readInput(req, requirementsSchemas.linkTestCasesSchema, params), true),
);
