import "server-only";
import { runQuery } from "@/server/http/action";
import type { ListParams } from "@/shared/types";
import * as service from "./service";

export const listActivity = (params?: ListParams) => runQuery((ctx) => service.listActivity(ctx, params));
