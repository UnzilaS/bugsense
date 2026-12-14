import { route, readInput } from "@/server/http/route";
import * as ai from "@/modules/ai/service";
import * as aiSchemas from "@/modules/ai/schemas";

type P = { conversationId: string };
export const GET = route<P>(({ ctx, params }) =>
  ai.getConversation(ctx, aiSchemas.conversationRefSchema.parse(params).conversationId),
);
export const PATCH = route<P>(async ({ ctx, req, params }) => {
  const d = await readInput(req, aiSchemas.renameConversationSchema, params);
  return ai.renameConversation(ctx, d.conversationId, d.title);
});
export const DELETE = route<P>(({ ctx, params }) =>
  ai.deleteConversation(ctx, aiSchemas.conversationRefSchema.parse(params).conversationId),
);
