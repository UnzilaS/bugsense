import "server-only";
import { runQuery } from "@/server/http/action";
import type { ListParams } from "@/shared/types";
import * as service from "./service";

export const getBilling = () => runQuery((ctx) => service.getBilling(ctx));
export const listInvoices = (params?: ListParams) => runQuery((ctx) => service.listInvoices(ctx, params));
