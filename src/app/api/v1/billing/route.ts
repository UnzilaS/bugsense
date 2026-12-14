import { route } from "@/server/http/route";
import * as billing from "@/modules/billing/service";

export const GET = route(({ ctx }) => billing.getBilling(ctx));
