import { route, readInput } from "@/server/http/route";
import * as regression from "@/modules/regression/service";
import * as regressionSchemas from "@/modules/regression/schemas";

type P = { projectKey: string; suiteId: string };
export const POST = route<P>(async ({ ctx, req, params }) =>
  regression.addSuiteCases(ctx, await readInput(req, regressionSchemas.suiteCasesSchema, params)),
);
export const DELETE = route<P>(async ({ ctx, req, params }) =>
  regression.removeSuiteCases(ctx, await readInput(req, regressionSchemas.suiteCasesSchema, params)),
);
