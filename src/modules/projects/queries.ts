import "server-only";
import { runQuery } from "@/server/http/action";
import type { ListParams } from "@/shared/types";
import * as service from "./service";

export const listProjects = (params?: ListParams) => runQuery((ctx) => service.listProjects(ctx, params));
export const getProject = (projectKey: string) => runQuery((ctx) => service.getProject(ctx, projectKey));
