import { z } from "zod";
import { DefectStatus, Priority, Severity } from "@/generated/prisma/enums";
import { entityKey, id, listParamsSchema, optionalText, projectKey, shortText, tags, title } from "@/shared/validation";

export const listDefectsSchema = listParamsSchema.extend({ projectKey });

export const createDefectSchema = z.object({
  projectKey,
  title,
  description: optionalText,
  stepsToReproduce: z.array(z.string().trim().min(1).max(2000)).max(50).default([]),
  expectedResult: optionalText,
  actualResult: optionalText,
  severity: z.enum(Severity).default("MAJOR"),
  priority: z.enum(Priority).default("MEDIUM"),
  module: shortText.optional(),
  environment: shortText.optional(),
  foundInBuild: shortText.optional(),
  labels: tags.default([]),
  assigneeId: id.optional(),
  /** Logged from a failed execution: links the run, case and requirement. */
  executionId: id.optional(),
  testCaseKey: entityKey.optional(),
  requirementKey: entityKey.optional(),
  aiDrafted: z.boolean().default(false),
});

export const updateDefectSchema = z.object({
  projectKey,
  key: entityKey,
  title: title.optional(),
  description: optionalText,
  stepsToReproduce: z.array(z.string().trim().min(1).max(2000)).max(50).optional(),
  expectedResult: optionalText,
  actualResult: optionalText,
  severity: z.enum(Severity).optional(),
  priority: z.enum(Priority).optional(),
  status: z.enum(DefectStatus).optional(),
  module: shortText.optional().nullable(),
  environment: shortText.optional().nullable(),
  foundInBuild: shortText.optional().nullable(),
  fixedInBuild: shortText.optional().nullable(),
  labels: tags.optional(),
  assigneeId: id.optional().nullable(),
  duplicateOfKey: entityKey.optional().nullable(),
});

export const defectRefSchema = z.object({ projectKey, key: entityKey });

export const addCommentSchema = z.object({
  projectKey,
  key: entityKey,
  body: z.string().trim().min(1).max(10_000),
  mentions: z.array(id).max(20).default([]),
});

export const deleteCommentSchema = z.object({ projectKey, key: entityKey, commentId: id });

export const addAttachmentSchema = z.object({
  projectKey,
  key: entityKey,
  fileName: z.string().trim().min(1).max(255),
  mimeType: z
    .string()
    .regex(/^(image\/(png|jpeg|gif|webp)|video\/(mp4|webm)|text\/(plain|csv)|application\/(pdf|json|zip|x-har\+json))$/, "This file type is not allowed."),
  sizeBytes: z.number().int().min(1).max(25 * 1024 * 1024, "Files must be 25 MB or smaller."),
  checksum: z.string().max(128).optional(),
});

export const deleteAttachmentSchema = z.object({ projectKey, key: entityKey, attachmentId: id });

export type CreateDefectInput = z.infer<typeof createDefectSchema>;
export type UpdateDefectInput = z.infer<typeof updateDefectSchema>;
export type AddCommentInput = z.infer<typeof addCommentSchema>;
export type AddAttachmentInput = z.infer<typeof addAttachmentSchema>;
