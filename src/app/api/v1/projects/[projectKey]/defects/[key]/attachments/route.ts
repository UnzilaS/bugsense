import { route, readInput } from "@/server/http/route";
import * as defects from "@/modules/defects/service";
import * as defectsSchemas from "@/modules/defects/schemas";

type P = { projectKey: string; key: string };
/** Register attachment metadata; the file itself goes to object storage. */
export const POST = route<P>(async ({ ctx, req, params }) =>
  defects.addAttachment(ctx, await readInput(req, defectsSchemas.addAttachmentSchema, params)),
);
