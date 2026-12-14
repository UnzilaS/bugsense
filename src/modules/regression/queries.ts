import "server-only";
import { runQuery } from "@/server/http/action";
import type { ListParams } from "@/shared/types";
import * as service from "./service";

export const listSuites = (projectKey: string, params?: ListParams) =>
  runQuery((ctx) => service.listSuites(ctx, projectKey, params));
export const getSuite = (projectKey: string, suiteId: string) =>
  runQuery((ctx) => service.getSuite(ctx, projectKey, suiteId));
