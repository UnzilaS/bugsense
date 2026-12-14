import { route, readInput } from "@/server/http/route";
import * as ai from "@/modules/ai/service";
import * as aiSchemas from "@/modules/ai/schemas";

type P = { projectKey: string; generationId: string };
/** Accept or reject drafts: { accept: number[], reject: number[], edits? } */
export const POST = route<P>(async ({ ctx, req, params }) =>
  ai.reviewDrafts(ctx, await readInput(req, aiSchemas.reviewDraftsSchema, params)),
);
