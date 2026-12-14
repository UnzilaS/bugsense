import { TenancyViolationError } from "@/core/errors";

/**
 * Models whose rows belong to exactly one organization (have `organizationId`).
 * Every new tenant model must be added here; the tenancy test suite checks this list
 * against the Prisma schema.
 */
export const TENANT_MODELS = new Set<string>([
  "OrganizationMembership",
  "Project",
  "ProjectMembership",
  "ProjectStar",
  "ProjectCounter",
  "Requirement",
  "RequirementVersion",
  "TestCase",
  "TestCaseVersion",
  "TestStep",
  "RequirementTestCase",
  "TestPlan",
  "TestPlanCase",
  "TestRun",
  "TestExecution",
  "TestStepExecution",
  "Defect",
  "DefectComment",
  "DefectAttachment",
  "RegressionSuite",
  "RegressionSuiteCase",
  "AIConversation",
  "AIMessage",
  "AIGeneration",
  "AIUsage",
  "Notification",
  "ActivityLog",
  "Integration",
  "Subscription",
  "Invoice",
]);

const WHERE_OPERATIONS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
  "update",
  "updateMany",
  "updateManyAndReturn",
  "delete",
  "deleteMany",
]);

const CREATE_OPERATIONS = new Set(["create", "createMany", "createManyAndReturn"]);

type Args = Record<string, unknown> & {
  where?: Record<string, unknown>;
  data?: unknown;
  create?: Record<string, unknown>;
};

function withOrgData(data: unknown, organizationId: string, model: string): unknown {
  if (Array.isArray(data)) return data.map((d) => withOrgData(d, organizationId, model));
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (record.organizationId !== undefined && record.organizationId !== organizationId) {
      throw new TenancyViolationError(
        `${model}: refusing to write a row for another organization.`,
      );
    }
    return { ...record, organizationId };
  }
  return data;
}

/**
 * Pure function: returns the query args with the organization filter applied.
 * Kept separate from the Prisma extension so it can be unit tested without a database.
 */
export function scopeArgs(
  model: string,
  operation: string,
  args: Args | undefined,
  organizationId: string,
): Args | undefined {
  if (!TENANT_MODELS.has(model)) return args;
  if (!organizationId) {
    throw new TenancyViolationError(`${model}.${operation}: no organization in context.`);
  }
  const next: Args = { ...(args ?? {}) };

  if (WHERE_OPERATIONS.has(operation)) {
    const where = next.where ?? {};
    if (where.organizationId !== undefined && where.organizationId !== organizationId) {
      throw new TenancyViolationError(
        `${model}.${operation}: query targets another organization.`,
      );
    }
    next.where = { ...where, organizationId };
  } else if (CREATE_OPERATIONS.has(operation)) {
    next.data = withOrgData(next.data, organizationId, model);
  } else if (operation === "upsert") {
    const where = next.where ?? {};
    next.where = { ...where, organizationId };
    next.create = withOrgData(next.create, organizationId, model) as Record<string, unknown>;
  } else {
    throw new TenancyViolationError(
      `${model}.${operation}: operation is not allowed through the tenant client.`,
    );
  }
  return next;
}
