import { z } from "zod";
import { Priority, RegressionSuiteKind, TestCaseType } from "@/generated/prisma/enums";
import { entityKey, id, listParamsSchema, optionalText, projectKey, shortText } from "@/shared/validation";

export const suiteRuleSchema = z.object({
  priority: z.array(z.enum(Priority)).optional(),
  type: z.array(z.enum(TestCaseType)).optional(),
  modules: z.array(shortText).optional(),
  tags: z.array(shortText).optional(),
  regressionOnly: z.boolean().optional(),
});

export const listSuitesSchema = listParamsSchema.extend({ projectKey });

export const createSuiteSchema = z.object({
  projectKey,
  name: z.string().trim().min(2).max(120),
  description: optionalText,
  kind: z.enum(RegressionSuiteKind).default("STATIC"),
  rule: suiteRuleSchema.optional(),
  ownerId: id.optional(),
  testCaseKeys: z.array(entityKey).max(2000).default([]),
});

export const updateSuiteSchema = z.object({
  projectKey,
  suiteId: id,
  name: z.string().trim().min(2).max(120).optional(),
  description: optionalText,
  rule: suiteRuleSchema.optional().nullable(),
  ownerId: id.optional().nullable(),
});

export const suiteRefSchema = z.object({ projectKey, suiteId: id });

export const suiteCasesSchema = z.object({
  projectKey,
  suiteId: id,
  testCaseKeys: z.array(entityKey).min(1).max(2000),
  reason: shortText.optional(),
});

export type SuiteRule = z.infer<typeof suiteRuleSchema>;
export type CreateSuiteInput = z.infer<typeof createSuiteSchema>;
export type UpdateSuiteInput = z.infer<typeof updateSuiteSchema>;
export type SuiteCasesInput = z.infer<typeof suiteCasesSchema>;
