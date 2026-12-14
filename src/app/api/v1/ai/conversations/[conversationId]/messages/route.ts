import { route, readInput } from "@/server/http/route";
import * as ai from "@/modules/ai/service";
import * as aiSchemas from "@/modules/ai/schemas";

type P = { conversationId: string };
export const POST = route<P>(async ({ ctx, req, params }) =>
  ai.addMessage(ctx, await readInput(req, aiSchemas.addMessageSchema, params)),
);
