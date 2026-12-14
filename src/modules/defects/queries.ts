import "server-only";
import { runQuery } from "@/server/http/action";
import type { ListParams } from "@/shared/types";
import * as service from "./service";

export const listDefects = (projectKey: string, params?: ListParams) =>
  runQuery((ctx) => service.listDefects(ctx, projectKey, params));
export const getDefect = (projectKey: string, key: string) => runQuery((ctx) => service.getDefect(ctx, projectKey, key));
export const myOpenDefects = () => runQuery((ctx) => service.myOpenDefects(ctx));
