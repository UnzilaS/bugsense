import { z } from "zod";
import { route, readInput } from "@/server/http/route";
import * as notifications from "@/modules/notifications/service";
import * as notificationsSchemas from "@/modules/notifications/schemas";

/** Mark some read with { ids: [...] }, or all with { all: true }. */
export const POST = route(async ({ ctx, req }) => {
  const body = await readInput(req, z.object({ all: z.boolean().optional(), ids: z.array(z.string()).optional() }), {});
  if (body.all) return notifications.markAllRead(ctx);
  return notifications.markRead(ctx, notificationsSchemas.markReadSchema.parse(body));
});
