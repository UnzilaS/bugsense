import { z } from "zod";
import { ExecutionStatus, TestRunStatus } from "@/generated/prisma/enums";
import { entityKey, id, listParamsSchema, optionalText, projectKey, shortText } from "@/shared/validation";

export const listTestRunsSchema = listParamsSchema.extend({ projectKey });

export const createTestRunSchema = z
  .object({
    projectKey,
    /** Run a plan's scope ... */
    planKey: entityKey.optional(),
    /** ... or a regression suite's cases. */
    regressionSuiteId: id.optional(),
    name: z.string().trim().min(2).max(120).optional(),
    environment: shortText.optional(),
    buildVersion: shortText.optional(),
    /** Default assignee for cases the plan has not assigned. */
    assigneeId: id.optional(),
  })
  .refine((r) => Boolean(r.planKey) !== Boolean(r.regressionSuiteId), {
    message: "Choose either a test plan or a regression suite.",
    path: ["planKey"],
  });

export const updateTestRunSchema = z.object({
  runId: id,
  name: z.string().trim().min(2).max(120).optional(),
  environment: shortText.optional().nullable(),
  buildVersion: shortText.optional().nullable(),
  status: z.enum(TestRunStatus).optional(),
});

export const runRefSchema = z.object({ runId: id });
export const executionRefSchema = z.object({ executionId: id });

export const recordExecutionSchema = z.object({
  executionId: id,
  /** Omit to derive from the step results. */
  status: z.enum(ExecutionStatus).optional(),
  actualResult: optionalText,
  notes: optionalText,
  durationSec: z.number().int().min(0).max(86_400).optional(),
  steps: z
    .array(
      z.object({
        stepId: id,
        status: z.enum(ExecutionStatus),
        actualResult: optionalText,
      }),
    )
    .max(100)
    .default([]),
});

export const assignExecutionsSchema = z.object({
  runId: id,
  executionIds: z.array(id).min(1).max(2000),
  assigneeId: id.nullable(),
});

export type CreateTestRunInput = z.infer<typeof createTestRunSchema>;
export type UpdateTestRunInput = z.infer<typeof updateTestRunSchema>;
export type RecordExecutionInput = z.infer<typeof recordExecutionSchema>;
export type AssignExecutionsInput = z.infer<typeof assignExecutionsSchema>;
