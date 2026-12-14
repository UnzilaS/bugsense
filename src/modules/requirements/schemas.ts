import { z } from "zod";
import { Priority, RequirementStatus, RequirementType } from "@/generated/prisma/enums";
import { entityKey, id, listParamsSchema, optionalText, projectKey, shortText, title } from "@/shared/validation";

export const acceptanceCriteria = z.array(z.string().trim().min(1).max(1000)).max(50);

export const listRequirementsSchema = listParamsSchema.extend({ projectKey });

export const createRequirementSchema = z.object({
  projectKey,
  title,
  description: optionalText,
  acceptanceCriteria: acceptanceCriteria.default([]),
  type: z.enum(RequirementType).default("STORY"),
  status: z.enum(RequirementStatus).default("DRAFT"),
  priority: z.enum(Priority).default("MEDIUM"),
  module: shortText.optional(),
  ownerId: id.optional(),
  parentKey: entityKey.optional(),
  externalRef: shortText.optional(),
});

export const updateRequirementSchema = z.object({
  projectKey,
  key: entityKey,
  title: title.optional(),
  description: optionalText,
  acceptanceCriteria: acceptanceCriteria.optional(),
  changeNote: shortText.optional(),
  type: z.enum(RequirementType).optional(),
  status: z.enum(RequirementStatus).optional(),
  priority: z.enum(Priority).optional(),
  module: shortText.optional().nullable(),
  ownerId: id.optional().nullable(),
  externalRef: shortText.optional().nullable(),
});

export const requirementRefSchema = z.object({ projectKey, key: entityKey });

export const linkTestCasesSchema = z.object({
  projectKey,
  key: entityKey,
  testCaseKeys: z.array(entityKey).min(1).max(200),
});

export type CreateRequirementInput = z.infer<typeof createRequirementSchema>;
export type UpdateRequirementInput = z.infer<typeof updateRequirementSchema>;
export type LinkTestCasesInput = z.infer<typeof linkTestCasesSchema>;
