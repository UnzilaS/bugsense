import { route } from "@/server/http/route";
import * as notifications from "@/modules/notifications/service";

export const GET = route(({ ctx }) => notifications.unreadCount(ctx));
