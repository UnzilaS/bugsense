import "server-only";
import { runQuery } from "@/server/http/action";
import type { ListParams } from "@/shared/types";
import * as service from "./service";

export const listTestPlans = (projectKey: string, params?: ListParams) =>
  runQuery((ctx) => service.listTestPlans(ctx, projectKey, params));
export const getTestPlan = (projectKey: string, key: string) =>
  runQuery((ctx) => service.getTestPlan(ctx, projectKey, key));
