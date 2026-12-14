import { route } from "@/server/http/route";
import * as defects from "@/modules/defects/service";
import * as defectsSchemas from "@/modules/defects/schemas";

type P = { projectKey: string; key: string; attachmentId: string };
export const DELETE = route<P>(({ ctx, params }) => {
  const d = defectsSchemas.deleteAttachmentSchema.parse(params);
  return defects.deleteAttachment(ctx, d.projectKey, d.key, d.attachmentId);
});
