import { route, readListParams } from "@/server/http/route";
import * as billing from "@/modules/billing/service";

export const GET = route(({ ctx, req }) => billing.listInvoices(ctx, readListParams(req)));
