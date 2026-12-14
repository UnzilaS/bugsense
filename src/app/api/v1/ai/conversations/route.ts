import { route, readInput, readListParams } from "@/server/http/route";
import * as ai from "@/modules/ai/service";
import * as aiSchemas from "@/modules/ai/schemas";

export const GET = route(({ ctx, req }) => ai.listConversations(ctx, readListParams(req)));
export const POST = route(async ({ ctx, req }) =>
  ai.createConversation(ctx, await readInput(req, aiSchemas.createConversationSchema, {})),
);
