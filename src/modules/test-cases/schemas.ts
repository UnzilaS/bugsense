import { z } from "zod";
import { AutomationStatus, Priority, TestCaseStatus, TestCaseType } from "@/generated/prisma/enums";
import { entityKey, id, listParamsSchema, optionalText, projectKey, shortText, tags, title } from "@/shared/validation";

export const testStepInput = z.object({
  action: z.string().trim().min(1).max(2000),
  expectedResult: z.string().trim().min(1).max(2000),
  testData: z.string().trim().max(2000).optional().nullable(),
});

export const listTestCasesSchema = listParamsSchema.extend({ projectKey });

export const createTestCaseSchema = z.object({
  projectKey,
  title,
  preconditions: optionalText,
  testData: optionalText,
  estimatedMinutes: z.number().int().min(0).max(1440).optional(),
  steps: z.array(testStepInput).min(1, "Add at least one step.").max(100),
  type: z.enum(TestCaseType).default("FUNCTIONAL"),
  priority: z.enum(Priority).default("MEDIUM"),
  status: z.enum(TestCaseStatus).default("DRAFT"),
  automation: z.enum(AutomationStatus).default("MANUAL"),
  module: shortText.optional(),
  folder: shortText.optional(),
  tags: tags.default([]),
  ownerId: id.optional(),
  isRegression: z.boolean().default(false),
  requirementKeys: z.array(entityKey).max(50).default([]),
});

export const updateTestCaseSchema = z.object({
  projectKey,
  key: entityKey,
  title: title.optional(),
  preconditions: optionalText,
  testData: optionalText,
  estimatedMinutes: z.number().int().min(0).max(1440).optional().nullable(),
  steps: z.array(testStepInput).min(1).max(100).optional(),
  changeNote: shortText.optional(),
  type: z.enum(TestCaseType).optional(),
  priority: z.enum(Priority).optional(),
  status: z.enum(TestCaseStatus).optional(),
  automation: z.enum(AutomationStatus).optional(),
  module: shortText.optional().nullable(),
  folder: shortText.optional().nullable(),
  tags: tags.optional(),
  ownerId: id.optional().nullable(),
  isRegression: z.boolean().optional(),
  needsReview: z.boolean().optional(),
});

export const testCaseRefSchema = z.object({ projectKey, key: entityKey });

export type TestStepInput = z.infer<typeof testStepInput>;
export type CreateTestCaseInput = z.infer<typeof createTestCaseSchema>;
export type UpdateTestCaseInput = z.infer<typeof updateTestCaseSchema>;
