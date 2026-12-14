import { route, readInput } from "@/server/http/route";
import * as defects from "@/modules/defects/service";
import * as defectsSchemas from "@/modules/defects/schemas";

type P = { projectKey: string; key: string };
export const GET = route<P>(({ ctx, params }) => {
  const d = defectsSchemas.defectRefSchema.parse(params);
  return defects.getDefect(ctx, d.projectKey, d.key);
});
export const PATCH = route<P>(async ({ ctx, req, params }) =>
  defects.updateDefect(ctx, await readInput(req, defectsSchemas.updateDefectSchema, params)),
);
export const DELETE = route<P>(({ ctx, params }) => {
  const d = defectsSchemas.defectRefSchema.parse(params);
  return defects.deleteDefect(ctx, d.projectKey, d.key);
});
