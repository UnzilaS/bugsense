import "server-only";
import { runQuery } from "@/server/http/action";
import type { ListParams } from "@/shared/types";
import * as service from "./service";

export const listTestRuns = (projectKey: string, params?: ListParams) =>
  runQuery((ctx) => service.listTestRuns(ctx, projectKey, params));
export const getTestRun = (runId: string) => runQuery((ctx) => service.getTestRun(ctx, runId));
export const getExecution = (executionId: string) => runQuery((ctx) => service.getExecution(ctx, executionId));
export const myOpenExecutions = () => runQuery((ctx) => service.myOpenExecutions(ctx));
