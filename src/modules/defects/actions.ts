"use server";

import { runAction } from "@/server/http/action";
import * as service from "./service";
import {
  addAttachmentSchema,
  addCommentSchema,
  createDefectSchema,
  defectRefSchema,
  deleteAttachmentSchema,
  deleteCommentSchema,
  updateDefectSchema,
} from "./schemas";

export async function createDefectAction(input: unknown) {
  return runAction(createDefectSchema, input, service.createDefect);
}
export async function updateDefectAction(input: unknown) {
  return runAction(updateDefectSchema, input, service.updateDefect);
}
export async function deleteDefectAction(input: unknown) {
  return runAction(defectRefSchema, input, (ctx, d) => service.deleteDefect(ctx, d.projectKey, d.key));
}
export async function addDefectCommentAction(input: unknown) {
  return runAction(addCommentSchema, input, service.addComment);
}
export async function deleteDefectCommentAction(input: unknown) {
  return runAction(deleteCommentSchema, input, (ctx, d) => service.deleteComment(ctx, d.projectKey, d.key, d.commentId));
}
export async function addDefectAttachmentAction(input: unknown) {
  return runAction(addAttachmentSchema, input, service.addAttachment);
}
export async function deleteDefectAttachmentAction(input: unknown) {
  return runAction(deleteAttachmentSchema, input, (ctx, d) =>
    service.deleteAttachment(ctx, d.projectKey, d.key, d.attachmentId),
  );
}
