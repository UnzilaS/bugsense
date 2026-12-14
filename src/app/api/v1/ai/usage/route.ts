import { route } from "@/server/http/route";
import * as ai from "@/modules/ai/service";
import * as aiSchemas from "@/modules/ai/schemas";

export const GET = route(({ ctx, req }) => {
  const sp = new URL(req.url).searchParams;
  return ai.getUsageSummary(
    ctx,
    aiSchemas.usageQuerySchema.parse({ from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined }),
  );
});
