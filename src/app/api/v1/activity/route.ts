import { route, readListParams } from "@/server/http/route";
import * as activity from "@/modules/activity/service";

/** ?project=PAY&entityType=Defect&actor=<userId>&action=defect.created */
export const GET = route(({ ctx, req }) => activity.listActivity(ctx, readListParams(req)));
