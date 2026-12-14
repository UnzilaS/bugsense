import "server-only";
import { runQuery } from "@/server/http/action";
import type { ListParams } from "@/shared/types";
import type { UsageQuery } from "./schemas";
import * as service from "./service";

export const listConversations = (params?: ListParams) => runQuery((ctx) => service.listConversations(ctx, params));
export const getConversation = (conversationId: string) =>
  runQuery((ctx) => service.getConversation(ctx, conversationId));
export const listGenerations = (projectKey: string, params?: ListParams) =>
  runQuery((ctx) => service.listGenerations(ctx, projectKey, params));
export const getGeneration = (projectKey: string, generationId: string) =>
  runQuery((ctx) => service.getGeneration(ctx, projectKey, generationId));
export const getUsageSummary = (query?: UsageQuery) => runQuery((ctx) => service.getUsageSummary(ctx, query));
export const pendingReviews = () => runQuery((ctx) => service.pendingReviews(ctx));
