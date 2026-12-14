import { route, readInput } from "@/server/http/route";
import * as regression from "@/modules/regression/service";
import * as regressionSchemas from "@/modules/regression/schemas";

type P = { projectKey: string; suiteId: string };
export const GET = route<P>(({ ctx, params }) => {
  const d = regressionSchemas.suiteRefSchema.parse(params);
  return regression.getSuite(ctx, d.projectKey, d.suiteId);
});
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  regression.updateSuite(ctx, await readInput(req, regressionSchemas.updateSuiteSchema, params)),
);
export const DELETE = route<P>(({ ctx, params }) => {
  const d = regressionSchemas.suiteRefSchema.parse(params);
  return regression.deleteSuite(ctx, d.projectKey, d.suiteId);
});
