import { route } from "@/server/http/route";
import * as analytics from "@/modules/analytics/service";

export const GET = route(({ ctx }) => analytics.getOrgDashboard(ctx));
