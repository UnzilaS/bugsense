import "server-only";
import { runQuery } from "@/server/http/action";
import * as service from "./service";

export const getProjectAnalytics = (projectKey: string, days?: number) =>
  runQuery((ctx) => service.getProjectAnalytics(ctx, projectKey, days));
export const getOrgDashboard = () => runQuery((ctx) => service.getOrgDashboard(ctx));
