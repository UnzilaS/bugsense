import { route, readListParams } from "@/server/http/route";
import * as notifications from "@/modules/notifications/service";

/** ?unread=true&type=MENTION */
export const GET = route(({ ctx, req }) => notifications.listNotifications(ctx, readListParams(req)));
