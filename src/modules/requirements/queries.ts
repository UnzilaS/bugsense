import "server-only";
import { runQuery } from "@/server/http/action";
import type { ListParams } from "@/shared/types";
import * as service from "./service";

export const listRequirements = (projectKey: string, params?: ListParams) =>
  runQuery((ctx) => service.listRequirements(ctx, projectKey, params));
export const getRequirement = (projectKey: string, key: string) =>
  runQuery((ctx) => service.getRequirement(ctx, projectKey, key));
