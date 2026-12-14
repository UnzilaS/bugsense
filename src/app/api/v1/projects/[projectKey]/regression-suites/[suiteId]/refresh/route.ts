import { route } from "@/server/http/route";
import * as regression from "@/modules/regression/service";
import * as regressionSchemas from "@/modules/regression/schemas";

type P = { projectKey: string; suiteId: string };
export const POST = route<P>(({ ctx, params }) => {
  const d = regressionSchemas.suiteRefSchema.parse(params);
  return regression.refreshSuite(ctx, d.projectKey, d.suiteId);
});
