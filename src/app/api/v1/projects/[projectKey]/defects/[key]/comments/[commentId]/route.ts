import { route } from "@/server/http/route";
import * as defects from "@/modules/defects/service";
import * as defectsSchemas from "@/modules/defects/schemas";

type P = { projectKey: string; key: string; commentId: string };
export const DELETE = route<P>(({ ctx, params }) => {
  const d = defectsSchemas.deleteCommentSchema.parse(params);
  return defects.deleteComment(ctx, d.projectKey, d.key, d.commentId);
});
