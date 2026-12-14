import { route, readInput } from "@/server/http/route";
import * as defects from "@/modules/defects/service";
import * as defectsSchemas from "@/modules/defects/schemas";

type P = { projectKey: string; key: string };
export const POST = route<P>(async ({ ctx, req, params }) =>
  defects.addComment(ctx, await readInput(req, defectsSchemas.addCommentSchema, params)),
);
