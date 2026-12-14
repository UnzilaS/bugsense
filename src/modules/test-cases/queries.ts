import "server-only";
import { runQuery } from "@/server/http/action";
import type { ListParams } from "@/shared/types";
import * as service from "./service";

export const listTestCases = (projectKey: string, params?: ListParams) =>
  runQuery((ctx) => service.listTestCases(ctx, projectKey, params));
export const getTestCase = (projectKey: string, key: string) =>
  runQuery((ctx) => service.getTestCase(ctx, projectKey, key));
