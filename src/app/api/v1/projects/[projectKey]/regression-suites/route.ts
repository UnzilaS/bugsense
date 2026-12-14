import { route, readInput, readListParams } from "@/server/http/route";
import { projectKey } from "@/shared/validation";
import * as regression from "@/modules/regression/service";
import * as regressionSchemas from "@/modules/regression/schemas";

type P = { projectKey: string };
export const GET = route<P>(({ ctx, req, params }) =>
  regression.listSuites(ctx, projectKey.parse(params.projectKey), readListParams(req)),
);
export const POST = route<P>(async ({ ctx, req, params }) =>
  regression.createSuite(ctx, await readInput(req, regressionSchemas.createSuiteSchema, params)),
);
