import { route } from "@/server/http/route";
import * as analytics from "@/modules/analytics/service";
import * as analyticsSchemas from "@/modules/analytics/schemas";

type P = { projectKey: string };
export const GET = route<P>(({ ctx, req, params }) => {
  const d = analyticsSchemas.analyticsRangeSchema.parse({
    ...params,
    days: new URL(req.url).searchParams.get("days") ?? undefined,
  });
  return analytics.getProjectAnalytics(ctx, d.projectKey!, d.days);
});
