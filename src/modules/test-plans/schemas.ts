import { z } from "zod";
import { TestPlanStatus } from "@/generated/prisma/enums";
import { entityKey, id, isoDate, listParamsSchema, optionalText, projectKey, shortText } from "@/shared/validation";

export const listTestPlansSchema = listParamsSchema.extend({ projectKey });

const planFields = {
  name: z.string().trim().min(2).max(120),
  description: optionalText,
  release: shortText.optional().nullable(),
  status: z.enum(TestPlanStatus).optional(),
  environments: z.array(shortText).max(20).optional(),
  startDate: isoDate.optional().nullable(),
  endDate: isoDate.optional().nullable(),
  ownerId: id.optional().nullable(),
};

export const createTestPlanSchema = z
  .object({
    projectKey,
    ...planFields,
    testCaseKeys: z.array(entityKey).max(2000).default([]),
  })
  .refine((p) => !p.startDate || !p.endDate || p.startDate <= p.endDate, {
    message: "End date must be on or after the start date.",
    path: ["endDate"],
  });

export const updateTestPlanSchema = z
  .object({ projectKey, key: entityKey, ...planFields, name: planFields.name.optional() })
  .refine((p) => !p.startDate || !p.endDate || p.startDate <= p.endDate, {
    message: "End date must be on or after the start date.",
    path: ["endDate"],
  });

export const testPlanRefSchema = z.object({ projectKey, key: entityKey });

export const planCasesSchema = z.object({
  projectKey,
  key: entityKey,
  testCaseKeys: z.array(entityKey).min(1).max(2000),
  /** For add/assign: who runs these cases by default. null clears the assignee. */
  assigneeId: id.optional().nullable(),
});

export type CreateTestPlanInput = z.infer<typeof createTestPlanSchema>;
export type UpdateTestPlanInput = z.infer<typeof updateTestPlanSchema>;
export type PlanCasesInput = z.infer<typeof planCasesSchema>;
