"use server";

import { runAction } from "@/server/http/action";
import * as service from "./service";
import {
  addMessageSchema,
  conversationRefSchema,
  createConversationSchema,
  renameConversationSchema,
  requestGenerationSchema,
  reviewDraftsSchema,
  updateGenerationSchema,
} from "./schemas";

export async function createConversationAction(input: unknown) {
  return runAction(createConversationSchema, input, service.createConversation);
}
export async function addMessageAction(input: unknown) {
  return runAction(addMessageSchema, input, service.addMessage);
}
export async function renameConversationAction(input: unknown) {
  return runAction(renameConversationSchema, input, (ctx, d) => service.renameConversation(ctx, d.conversationId, d.title));
}
export async function deleteConversationAction(input: unknown) {
  return runAction(conversationRefSchema, input, (ctx, d) => service.deleteConversation(ctx, d.conversationId));
}
export async function requestGenerationAction(input: unknown) {
  return runAction(requestGenerationSchema, input, service.requestGeneration);
}
export async function reviewDraftsAction(input: unknown) {
  return runAction(reviewDraftsSchema, input, service.reviewDrafts);
}
export async function updateGenerationAction(input: unknown) {
  return runAction(updateGenerationSchema, input, service.updateGeneration);
}
