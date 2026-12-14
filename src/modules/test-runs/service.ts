import "server-only";
import type { ExecutionStatus, Prisma } from "@/generated/prisma/client";
import type { ServiceContext } from "@/server/auth/session";
import { authorize, canMap, requireProject, requireProjectById } from "@/server/auth/authorize";
import { logActivity, notify } from "@/server/activity";
import { filterList, orderByFrom, pageWindow, toPage } from "@/server/db/pagination";
import { assertOrgMembers, userRefs } from "@/server/users";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/core/errors";
import { can } from "@/core/rbac/permissions";
import type { ListParams } from "@/shared/types";
import type {
  AssignExecutionsInput,
  CreateTestRunInput,
  RecordExecutionInput,
  UpdateTestRunInput,
} from "./schemas";

const DONE: ExecutionStatus[] = ["PASSED", "FAILED", "BLOCKED", "SKIPPED"];

/** Roll step results up into one execution status. */
export function deriveStatus(steps: ExecutionStatus[], totalSteps: number): ExecutionStatus {
  if (steps.includes("FAILED")) return "FAILED";
  if (steps.includes("BLOCKED")) return "BLOCKED";
  const passed = steps.filter((s) => s === "PASSED").length;
  if (totalSteps > 0 && passed === totalSteps) return "PASSED";
  if (steps.length && steps.every((s) => s === "SKIPPED")) return "SKIPPED";
  return steps.some((s) => s !== "UNTESTED") ? "IN_PROGRESS" : "UNTESTED";
}

function summarize(rows: { status: ExecutionStatus; _count: { _all: number } }[]) {
  const c = { total: 0, passed: 0, failed: 0, blocked: 0, skipped: 0, inProgress: 0, untested: 0 };
  for (const r of rows) {
    const n = r._count._all;
    c.total += n;
    if (r.status === "PASSED") c.passed += n;
    else if (r.status === "FAILED") c.failed += n;
    else if (r.status === "BLOCKED") c.blocked += n;
    else if (r.status === "SKIPPED") c.skipped += n;
    else if (r.status === "IN_PROGRESS") c.inProgress += n;
    else c.untested += n;
  }
  const executed = c.passed + c.failed + c.blocked + c.skipped;
  return { ...c, progress: c.total ? Math.round((executed / c.total) * 100) : 0 };
}

async function findRun(ctx: ServiceContext, runId: string) {
  const run = await ctx.db.testRun.findFirst({ where: { id: runId } });
  if (!run) throw new NotFoundError("Test run");
  return run;
}

export async function createTestRun(ctx: ServiceContext, input: CreateTestRunInput) {
  const { project } = await requireProject(ctx, input.projectKey, "plan:manage");
  await assertOrgMembers(ctx.actor.organizationId, [input.assigneeId]);
  let source: { planId?: string; suiteId?: string; name: string; cases: { testCaseId: string; assigneeId: string | null }[] };
  if (input.planKey) {
    const plan = await ctx.db.testPlan.findFirst({
      where: { projectId: project.id, key: input.planKey, deletedAt: null },
      include: { cases: { where: { testCase: { deletedAt: null } }, orderBy: { position: "asc" } } },
    });
    if (!plan) throw new NotFoundError("Test plan");
    if (plan.status === "ARCHIVED") throw new ConflictError("This plan is archived.");
    source = { planId: plan.id, name: plan.name, cases: plan.cases };
  } else {
    const suite = await ctx.db.regressionSuite.findFirst({
      where: { id: input.regressionSuiteId, projectId: project.id, deletedAt: null },
      include: { cases: { where: { testCase: { deletedAt: null } }, orderBy: { position: "asc" } } },
    });
    if (!suite) throw new NotFoundError("Regression suite");
    source = {
      suiteId: suite.id,
      name: suite.name,
      cases: suite.cases.map((c) => ({ testCaseId: c.testCaseId, assigneeId: null })),
    };
  }
  if (!source.cases.length) throw new ValidationError("There are no test cases to run.");

  const versions = await ctx.db.testCase.findMany({
    where: { id: { in: source.cases.map((c) => c.testCaseId) } },
    select: { id: true, currentVersion: true, versions: { select: { id: true, version: true } } },
  });
  const versionOf = new Map(
    versions.map((v) => [v.id, v.versions.find((x) => x.version === v.currentVersion)!.id]),
  );
  const organizationId = ctx.actor.organizationId;
  const run = await ctx.db.$transaction(async (tx) => {
    const r = await tx.testRun.create({
      data: {
        organizationId,
        projectId: project.id,
        testPlanId: source.planId,
        regressionSuiteId: source.suiteId,
        name: input.name ?? `${source.name}${input.environment ? ` · ${input.environment}` : ""}`,
        environment: input.environment,
        buildVersion: input.buildVersion,
        createdById: ctx.actor.userId,
      },
    });
    // Snapshot: each execution points at the case version that is current right now.
    await tx.testExecution.createMany({
      data: source.cases.map((c) => ({
        organizationId,
        testRunId: r.id,
        testCaseId: c.testCaseId,
        testCaseVersionId: versionOf.get(c.testCaseId)!,
        assigneeId: c.assigneeId ?? input.assigneeId ?? null,
      })),
    });
    return r;
  });
  const assignees = new Set(source.cases.map((c) => c.assigneeId ?? input.assigneeId).filter(Boolean) as string[]);
  for (const userId of assignees) {
    await notify(ctx.db, ctx, {
      userId,
      type: "RUN",
      title: `New test run: ${run.name}`,
      body: "You have test cases to execute.",
      href: `/test-execution?run=${run.id}`,
      entityType: "TestRun",
      entityId: run.id,
    });
  }
  await logActivity(ctx.db, ctx, {
    action: "run.created",
    entityType: "TestRun",
    entityId: run.id,
    projectId: project.id,
    summary: run.name,
    metadata: { cases: source.cases.length },
  });
  return { id: run.id, name: run.name, executions: source.cases.length };
}

export async function listTestRuns(ctx: ServiceContext, projectKey: string, params: ListParams = {}) {
  const { project } = await requireProject(ctx, projectKey, "plan:view");
  const f = params.filters ?? {};
  const where: Prisma.TestRunWhereInput = { projectId: project.id };
  if (filterList(f.status)) where.status = { in: filterList(f.status) as never };
  if (typeof f.planKey === "string") where.testPlan = { key: f.planKey.toUpperCase() };
  if (typeof f.regressionSuiteId === "string") where.regressionSuiteId = f.regressionSuiteId;
  if (params.q) where.name = { contains: params.q, mode: "insensitive" };
  const { skip, take } = pageWindow(params);
  const orderBy = orderByFrom(params.sort, ["name", "createdAt", "startedAt", "completedAt"], [{ createdAt: "desc" }]);
  const [rows, total] = await Promise.all([
    ctx.db.testRun.findMany({
      where,
      orderBy,
      skip,
      take,
      include: {
        testPlan: { select: { key: true, name: true } },
        regressionSuite: { select: { id: true, name: true } },
      },
    }),
    ctx.db.testRun.count({ where }),
  ]);
  const grouped = await ctx.db.testExecution.groupBy({
    by: ["testRunId", "status"],
    where: { testRunId: { in: rows.map((r) => r.id) } },
    _count: { _all: true },
  });
  const items = rows.map((r) => ({
    id: r.id,
    name: r.name,
    status: r.status,
    environment: r.environment,
    buildVersion: r.buildVersion,
    plan: r.testPlan,
    regressionSuite: r.regressionSuite,
    counts: summarize(grouped.filter((g) => g.testRunId === r.id)),
    startedAt: r.startedAt,
    completedAt: r.completedAt,
    createdAt: r.createdAt,
  }));
  return toPage(items, total, skip, take);
}

export async function getTestRun(ctx: ServiceContext, runId: string) {
  const run = await findRun(ctx, runId);
  const { project, projectRole } = await requireProjectById(ctx, run.projectId, "plan:view");
  const executions = await ctx.db.testExecution.findMany({
    where: { testRunId: run.id },
    orderBy: { createdAt: "asc" },
    include: {
      testCase: { select: { key: true, title: true, priority: true, module: true } },
      _count: { select: { defects: true } },
    },
  });
  const plan = run.testPlanId
    ? await ctx.db.testPlan.findFirst({ where: { id: run.testPlanId }, select: { key: true, name: true } })
    : null;
  const refs = await userRefs(executions.map((e) => e.assigneeId));
  const counts = summarize(
    Object.entries(
      executions.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.status]: (acc[e.status] ?? 0) + 1 }), {}),
    ).map(([status, n]) => ({ status: status as ExecutionStatus, _count: { _all: n } })),
  );
  return {
    id: run.id,
    name: run.name,
    status: run.status,
    environment: run.environment,
    buildVersion: run.buildVersion,
    project: { key: project.key, name: project.name },
    plan,
    counts,
    executions: executions.map((e) => ({
      id: e.id,
      caseKey: e.testCase.key,
      title: e.testCase.title,
      priority: e.testCase.priority,
      module: e.testCase.module,
      status: e.status,
      assignee: e.assigneeId ? refs.get(e.assigneeId) ?? null : null,
      durationSec: e.durationSec,
      executedAt: e.executedAt,
      defects: e._count.defects,
    })),
    startedAt: run.startedAt,
    completedAt: run.completedAt,
    createdAt: run.createdAt,
    can: canMap(ctx, ["plan:manage", "execution:execute", "execution:edit_any", "defect:create"], projectRole),
  };
}

export async function updateTestRun(ctx: ServiceContext, input: UpdateTestRunInput) {
  const run = await findRun(ctx, input.runId);
  const { project } = await requireProjectById(ctx, run.projectId, "plan:manage");
  const now = new Date();
  const updated = await ctx.db.testRun.update({
    where: { id: run.id },
    data: {
      name: input.name,
      environment: input.environment,
      buildVersion: input.buildVersion,
      status: input.status,
      startedAt: input.status === "IN_PROGRESS" && !run.startedAt ? now : undefined,
      completedAt: input.status === "COMPLETED" || input.status === "ABORTED" ? now : undefined,
    },
  });
  await logActivity(ctx.db, ctx, {
    action: "run.updated",
    entityType: "TestRun",
    entityId: run.id,
    projectId: project.id,
    summary: updated.name,
    metadata: { status: input.status },
  });
  return { id: updated.id, status: updated.status };
}

export async function deleteTestRun(ctx: ServiceContext, runId: string) {
  const run = await findRun(ctx, runId);
  const { project } = await requireProjectById(ctx, run.projectId, "plan:manage");
  await ctx.db.testRun.delete({ where: { id: run.id } });
  await logActivity(ctx.db, ctx, {
    action: "run.deleted",
    entityType: "TestRun",
    entityId: run.id,
    projectId: project.id,
    summary: run.name,
  });
}

export async function assignExecutions(ctx: ServiceContext, input: AssignExecutionsInput) {
  const run = await findRun(ctx, input.runId);
  await requireProjectById(ctx, run.projectId, "plan:manage");
  await assertOrgMembers(ctx.actor.organizationId, [input.assigneeId]);
  const res = await ctx.db.testExecution.updateMany({
    where: { testRunId: run.id, id: { in: input.executionIds } },
    data: { assigneeId: input.assigneeId },
  });
  await notify(ctx.db, ctx, {
    userId: input.assigneeId,
    type: "ASSIGNMENT",
    title: `${res.count} test(s) assigned to you`,
    body: run.name,
    href: `/test-execution?run=${run.id}`,
    entityType: "TestRun",
    entityId: run.id,
  });
  return { updated: res.count };
}

/** Everything the runner screen needs for one execution. */
export async function getExecution(ctx: ServiceContext, executionId: string) {
  const e = await ctx.db.testExecution.findFirst({
    where: { id: executionId },
    include: {
      testRun: { select: { id: true, name: true, projectId: true, environment: true, buildVersion: true } },
      testCase: { select: { key: true, title: true, priority: true, type: true } },
      testCaseVersion: { include: { steps: { orderBy: { position: "asc" } } } },
      stepExecutions: true,
      defects: { where: { deletedAt: null }, select: { key: true, title: true, severity: true, status: true } },
    },
  });
  if (!e) throw new NotFoundError("Execution");
  const { project, projectRole } = await requireProjectById(ctx, e.testRun.projectId, "plan:view");
  const results = new Map(e.stepExecutions.map((s) => [s.testStepId, s]));
  const refs = await userRefs([e.assigneeId, e.executedById]);
  return {
    id: e.id,
    status: e.status,
    actualResult: e.actualResult,
    notes: e.notes,
    durationSec: e.durationSec,
    executedAt: e.executedAt,
    assignee: e.assigneeId ? refs.get(e.assigneeId) ?? null : null,
    executedBy: e.executedById ? refs.get(e.executedById) ?? null : null,
    project: { key: project.key },
    run: { id: e.testRun.id, name: e.testRun.name, environment: e.testRun.environment, buildVersion: e.testRun.buildVersion },
    testCase: { ...e.testCase, version: e.testCaseVersion.version },
    preconditions: e.testCaseVersion.preconditions,
    testData: e.testCaseVersion.testData,
    steps: e.testCaseVersion.steps.map((s) => ({
      id: s.id,
      position: s.position,
      action: s.action,
      expectedResult: s.expectedResult,
      testData: s.testData,
      status: results.get(s.id)?.status ?? "UNTESTED",
      actualResult: results.get(s.id)?.actualResult ?? null,
    })),
    defects: e.defects,
    can: canMap(ctx, ["execution:execute", "execution:edit_any", "defect:create"], projectRole),
  };
}

/** Save step results and the overall result of one execution. */
export async function recordExecution(ctx: ServiceContext, input: RecordExecutionInput) {
  const e = await ctx.db.testExecution.findFirst({
    where: { id: input.executionId },
    include: {
      testRun: true,
      testCaseVersion: { include: { steps: { select: { id: true } } } },
    },
  });
  if (!e) throw new NotFoundError("Execution");
  const { project, projectRole } = await requireProjectById(ctx, e.testRun.projectId, "execution:execute");
  const canEditAny = can({ orgRole: ctx.actor.orgRole, projectRole }, "execution:edit_any");
  if (!canEditAny && e.assigneeId && e.assigneeId !== ctx.actor.userId) {
    throw new ForbiddenError("This test is assigned to someone else.");
  }
  if (e.testRun.status === "COMPLETED" || e.testRun.status === "ABORTED") {
    throw new ConflictError("This run is closed. Reopen it to record results.");
  }
  const stepIds = new Set(e.testCaseVersion.steps.map((s) => s.id));
  for (const s of input.steps) {
    if (!stepIds.has(s.stepId)) throw new ValidationError("A step does not belong to this test case version.");
  }
  const organizationId = ctx.actor.organizationId;
  const now = new Date();
  const result = await ctx.db.$transaction(async (tx) => {
    for (const s of input.steps) {
      await tx.testStepExecution.upsert({
        where: { testExecutionId_testStepId: { testExecutionId: e.id, testStepId: s.stepId } },
        update: { status: s.status, actualResult: s.actualResult },
        create: {
          organizationId,
          testExecutionId: e.id,
          testStepId: s.stepId,
          status: s.status,
          actualResult: s.actualResult,
        },
      });
    }
    const allSteps = await tx.testStepExecution.findMany({
      where: { testExecutionId: e.id },
      select: { status: true },
    });
    const status = input.status ?? deriveStatus(allSteps.map((s) => s.status), stepIds.size);
    const done = DONE.includes(status);
    const updated = await tx.testExecution.update({
      where: { id: e.id },
      data: {
        status,
        actualResult: input.actualResult,
        notes: input.notes,
        durationSec: input.durationSec,
        executedById: done ? ctx.actor.userId : undefined,
        executedAt: done ? now : undefined,
        assigneeId: e.assigneeId ?? ctx.actor.userId,
      },
    });
    if (e.testRun.status === "NOT_STARTED") {
      await tx.testRun.update({ where: { id: e.testRunId }, data: { status: "IN_PROGRESS", startedAt: now } });
    }
    return updated;
  });
  await logActivity(ctx.db, ctx, {
    action: "execution.recorded",
    entityType: "TestExecution",
    entityId: e.id,
    projectId: project.id,
    summary: `${result.status} in ${e.testRun.name}`,
    metadata: { status: result.status },
  });
  return { id: result.id, status: result.status, executedAt: result.executedAt };
}

/** Executions assigned to the current user that still need work, across projects. */
export async function myOpenExecutions(ctx: ServiceContext, limit = 50) {
  authorize(ctx, "org:view");
  const rows = await ctx.db.testExecution.findMany({
    where: {
      assigneeId: ctx.actor.userId,
      status: { in: ["UNTESTED", "IN_PROGRESS"] },
      testRun: { status: { in: ["NOT_STARTED", "IN_PROGRESS"] }, project: { deletedAt: null } },
    },
    orderBy: { createdAt: "asc" },
    take: limit,
    include: {
      testCase: { select: { key: true, title: true, priority: true } },
      testRun: { select: { id: true, name: true, project: { select: { key: true } } } },
    },
  });
  return rows.map((e) => ({
    executionId: e.id,
    caseKey: e.testCase.key,
    title: e.testCase.title,
    priority: e.testCase.priority,
    status: e.status,
    run: { id: e.testRun.id, name: e.testRun.name },
    projectKey: e.testRun.project.key,
  }));
}
