import "server-only";
import { runQuery } from "@/server/http/action";
import type { ListParams } from "@/shared/types";
import * as service from "./service";

export const listNotifications = (params?: ListParams) => runQuery((ctx) => service.listNotifications(ctx, params));
export const unreadCount = () => runQuery((ctx) => service.unreadCount(ctx));
