import { route, readInput, readListParams } from "@/server/http/route";
import { projectKey } from "@/shared/validation";
import * as defects from "@/modules/defects/service";
import * as defectsSchemas from "@/modules/defects/schemas";

type P = { projectKey: string };
export const GET = route<P>(({ ctx, req, params }) =>
  defects.listDefects(ctx, projectKey.parse(params.projectKey), readListParams(req)),
);
export const POST = route<P>(async ({ ctx, req, params }) =>
  defects.createDefect(ctx, await readInput(req, defectsSchemas.createDefectSchema, params)),
);
