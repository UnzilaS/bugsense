/** AI module inputs. Client-importable. */
import { z } from "zod";
import { AiGenerationKind, AiGenerationStatus, AutomationStatus, Priority, TestCaseType } from "@/generated/prisma/enums";
import { entityKey, id, listParamsSchema, projectKey, shortText, tags, title } from "@/shared/validation";
import { testStepInput } from "@/modules/test-cases/schemas";

// ------------------------------------------------------------ conversations

export const createConversationSchema = z.object({
  projectKey: projectKey.optional(),
  title: title.default("New conversation"),
  message: z.string().trim().min(1).max(20_000).optional(),
});

export const addMessageSchema = z.object({
  conversationId: id,
  content: z.string().trim().min(1).max(20_000),
});

export const renameConversationSchema = z.object({ conversationId: id, title });
export const conversationRefSchema = z.object({ conversationId: id });

// ------------------------------------------------------------ generations

/** One draft test case as the model returns it (and as stored in AIGeneration.output.items). */
export const draftTestCaseSchema = z.object({
  title,
  preconditions: z.string().trim().max(5000).nullable().optional(),
  testData: z.string().trim().max(5000).nullable().optional(),
  type: z.enum(TestCaseType).default("FUNCTIONAL"),
  priority: z.enum(Priority).default("MEDIUM"),
  automation: z.enum(AutomationStatus).default("MANUAL"),
  steps: z.array(testStepInput).min(1).max(100),
  tags: tags.default([]),
  rationale: z.string().trim().max(2000).optional(),
  /** Set by the server when a reviewer accepts or rejects the draft. */
  acceptedKey: z.string().optional(),
  rejected: z.boolean().optional(),
});
export type DraftTestCase = z.infer<typeof draftTestCaseSchema>;

export const draftOutputSchema = z.object({ items: z.array(draftTestCaseSchema).max(200) });
export type DraftOutput = z.infer<typeof draftOutputSchema>;

export const requestGenerationSchema = z.object({
  projectKey,
  kind: z.enum(AiGenerationKind),
  title: title.optional(),
  requirementKey: entityKey.optional(),
  conversationId: id.optional(),
  /** Free-form instructions for the model (focus areas, count, etc). */
  instructions: z.string().trim().max(5000).optional(),
  count: z.number().int().min(1).max(50).optional(),
});

export const listGenerationsSchema = listParamsSchema.extend({ projectKey });

export const reviewDraftsSchema = z.object({
  projectKey,
  generationId: id,
  accept: z.array(z.number().int().min(0)).max(200).default([]),
  reject: z.array(z.number().int().min(0)).max(200).default([]),
  /** Optional edits a reviewer made before accepting, by item index. */
  edits: z.record(z.string().regex(/^\d+$/), draftTestCaseSchema.partial()).optional(),
  module: shortText.optional(),
  folder: shortText.optional(),
});

export const updateGenerationSchema = z.object({
  projectKey,
  generationId: id,
  pinned: z.boolean().optional(),
  saved: z.boolean().optional(),
  tags: tags.optional(),
  title: title.optional(),
});

export const generationRefSchema = z.object({ projectKey, generationId: id });

export const usageQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const GENERATION_STATUSES = Object.values(AiGenerationStatus);

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type AddMessageInput = z.infer<typeof addMessageSchema>;
export type RequestGenerationInput = z.infer<typeof requestGenerationSchema>;
export type ReviewDraftsInput = z.infer<typeof reviewDraftsSchema>;
export type UpdateGenerationInput = z.infer<typeof updateGenerationSchema>;
export type UsageQuery = z.infer<typeof usageQuerySchema>;
