import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { ServiceContext } from "@/server/auth/session";
import { canMap, requireProject } from "@/server/auth/authorize";
import { logActivity, notify } from "@/server/activity";
import { nextKey } from "@/server/db/keys";
import { filterList, orderByFrom, pageWindow, toPage } from "@/server/db/pagination";
import { assertOrgMembers, userRefs } from "@/server/users";
import { NotFoundError, ValidationError } from "@/core/errors";
import type { ListParams } from "@/shared/types";
import type { CreateTestPlanInput, PlanCasesInput, UpdateTestPlanInput } from "./schemas";

type Counts = { total: number; passed: number; failed: number; blocked: number; skipped: number; untested: number };

/** Status counts from the most recent run of each plan. */
async function latestRunCounts(ctx: ServiceContext, planIds: string[]) {
  const map = new Map<string, Counts & { runId: string | null }>();
  if (!planIds.length) return map;
  const runs = await ctx.db.testRun.findMany({
    where: { testPlanId: { in: planIds } },
    orderBy: [{ testPlanId: "asc" }, { createdAt: "desc" }],
    distinct: ["testPlanId"],
    select: { id: true, testPlanId: true },
  });
  const grouped = await ctx.db.testExecution.groupBy({
    by: ["testRunId", "status"],
    where: { testRunId: { in: runs.map((r) => r.id) } },
    _count: { _all: true },
  });
  for (const r of runs) {
    const c = { runId: r.id, total: 0, passed: 0, failed: 0, blocked: 0, skipped: 0, untested: 0 };
    for (const g of grouped.filter((x) => x.testRunId === r.id)) {
      const n = g._count._all;
      c.total += n;
      if (g.status === "PASSED") c.passed += n;
      else if (g.status === "FAILED") c.failed += n;
      else if (g.status === "BLOCKED") c.blocked += n;
      else if (g.status === "SKIPPED") c.skipped += n;
      else c.untested += n;
    }
    map.set(r.testPlanId!, c);
  }
  return map;
}

async function findPlan(ctx: ServiceContext, projectId: string, key: string) {
  const p = await ctx.db.testPlan.findFirst({ where: { projectId, key, deletedAt: null } });
  if (!p) throw new NotFoundError("Test plan");
  return p;
}

async function caseIdsByKey(ctx: ServiceContext, projectId: string, keys: string[]) {
  if (!keys.length) return [];
  const cases = await ctx.db.testCase.findMany({
    where: { projectId, key: { in: keys }, deletedAt: null },
    select: { id: true, key: true },
  });
  if (cases.length !== new Set(keys).size) throw new ValidationError("Some test cases were not found.");
  return cases;
}

export async function listTestPlans(ctx: ServiceContext, projectKey: string, params: ListParams = {}) {
  const { project } = await requireProject(ctx, projectKey, "plan:view");
  const f = params.filters ?? {};
  const where: Prisma.TestPlanWhereInput = { projectId: project.id, deletedAt: null };
  if (filterList(f.status)) where.status = { in: filterList(f.status) as never };
  if (filterList(f.release)) where.release = { in: filterList(f.release) };
  if (params.q) where.name = { contains: params.q, mode: "insensitive" };
  const { skip, take } = pageWindow(params);
  const orderBy = orderByFrom(params.sort, ["name", "number", "startDate", "endDate", "updatedAt"], [
    { number: "desc" },
  ]);
  const [rows, total] = await Promise.all([
    ctx.db.testPlan.findMany({ where, orderBy, skip, take, include: { _count: { select: { cases: true, runs: true } } } }),
    ctx.db.testPlan.count({ where }),
  ]);
  const counts = await latestRunCounts(ctx, rows.map((r) => r.id));
  const refs = await userRefs(rows.map((r) => r.ownerId));
  const items = rows.map((p) => {
    const c = counts.get(p.id);
    return {
      id: p.id,
      key: p.key,
      name: p.name,
      release: p.release,
      status: p.status,
      owner: p.ownerId ? refs.get(p.ownerId) ?? null : null,
      startDate: p.startDate,
      endDate: p.endDate,
      environments: p.environments,
      caseCount: p._count.cases,
      runCount: p._count.runs,
      latestRun: c ?? null,
      updatedAt: p.updatedAt,
    };
  });
  return toPage(items, total, skip, take);
}

export async function getTestPlan(ctx: ServiceContext, projectKey: string, key: string) {
  const { project, projectRole } = await requireProject(ctx, projectKey, "plan:view");
  const p = await ctx.db.testPlan.findFirst({
    where: { projectId: project.id, key, deletedAt: null },
    include: {
      cases: {
        where: { testCase: { deletedAt: null } },
        orderBy: { position: "asc" },
        include: { testCase: { select: { id: true, key: true, title: true, priority: true, type: true, module: true } } },
      },
      runs: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!p) throw new NotFoundError("Test plan");
  const counts = await latestRunCounts(ctx, [p.id]);
  const runCounts = await ctx.db.testExecution.groupBy({
    by: ["testRunId", "status"],
    where: { testRunId: { in: p.runs.map((r) => r.id) } },
    _count: { _all: true },
  });
  const refs = await userRefs([p.ownerId, ...p.cases.map((c) => c.assigneeId)]);
  return {
    id: p.id,
    key: p.key,
    name: p.name,
    description: p.description,
    release: p.release,
    status: p.status,
    environments: p.environments,
    startDate: p.startDate,
    endDate: p.endDate,
    owner: p.ownerId ? refs.get(p.ownerId) ?? null : null,
    latestRun: counts.get(p.id) ?? null,
    cases: p.cases.map((c) => ({
      ...c.testCase,
      assignee: c.assigneeId ? refs.get(c.assigneeId) ?? null : null,
    })),
    runs: p.runs.map((r) => {
      const byStatus: Record<string, number> = {};
      for (const g of runCounts.filter((x) => x.testRunId === r.id)) byStatus[g.status] = g._count._all;
      return {
        id: r.id,
        name: r.name,
        environment: r.environment,
        buildVersion: r.buildVersion,
        status: r.status,
        startedAt: r.startedAt,
        completedAt: r.completedAt,
        counts: byStatus,
      };
    }),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    can: canMap(ctx, ["plan:manage", "execution:execute"], projectRole),
  };
}

export async function createTestPlan(ctx: ServiceContext, input: CreateTestPlanInput) {
  const { project } = await requireProject(ctx, input.projectKey, "plan:manage");
  await assertOrgMembers(ctx.actor.organizationId, [input.ownerId]);
  const cases = await caseIdsByKey(ctx, project.id, input.testCaseKeys);
  const organizationId = ctx.actor.organizationId;
  const plan = await ctx.db.$transaction(async (tx) => {
    const { number, key } = await nextKey(tx, project, "TEST_PLAN");
    const p = await tx.testPlan.create({
      data: {
        organizationId,
        projectId: project.id,
        key,
        number,
        name: input.name,
        description: input.description,
        release: input.release,
        status: input.status ?? "DRAFT",
        environments: input.environments ?? [],
        startDate: input.startDate,
        endDate: input.endDate,
        ownerId: input.ownerId ?? ctx.actor.userId,
        createdById: ctx.actor.userId,
      },
    });
    if (cases.length) {
      await tx.testPlanCase.createMany({
        data: cases.map((c, i) => ({ organizationId, testPlanId: p.id, testCaseId: c.id, position: i })),
      });
    }
    return p;
  });
  await logActivity(ctx.db, ctx, {
    action: "plan.created",
    entityType: "TestPlan",
    entityId: plan.id,
    entityKey: plan.key,
    projectId: project.id,
    summary: plan.name,
  });
  return { id: plan.id, key: plan.key, name: plan.name };
}

export async function updateTestPlan(ctx: ServiceContext, input: UpdateTestPlanInput) {
  const { project } = await requireProject(ctx, input.projectKey, "plan:manage");
  await assertOrgMembers(ctx.actor.organizationId, [input.ownerId]);
  const p = await findPlan(ctx, project.id, input.key);
  const updated = await ctx.db.testPlan.update({
    where: { id: p.id },
    data: {
      name: input.name,
      description: input.description,
      release: input.release,
      status: input.status,
      environments: input.environments,
      startDate: input.startDate,
      endDate: input.endDate,
      ownerId: input.ownerId,
    },
  });
  await logActivity(ctx.db, ctx, {
    action: "plan.updated",
    entityType: "TestPlan",
    entityId: p.id,
    entityKey: p.key,
    projectId: project.id,
    metadata: { status: input.status },
  });
  return { id: updated.id, key: updated.key, status: updated.status };
}

export async function deleteTestPlan(ctx: ServiceContext, projectKey: string, key: string) {
  const { project } = await requireProject(ctx, projectKey, "plan:manage");
  const p = await findPlan(ctx, project.id, key);
  await ctx.db.testPlan.update({ where: { id: p.id }, data: { deletedAt: new Date(), status: "ARCHIVED" } });
  await logActivity(ctx.db, ctx, {
    action: "plan.deleted",
    entityType: "TestPlan",
    entityId: p.id,
    entityKey: p.key,
    projectId: project.id,
  });
}

/** Add cases to a plan (optionally assigning them), or re-assign cases already in it. */
export async function addPlanCases(ctx: ServiceContext, input: PlanCasesInput) {
  const { project } = await requireProject(ctx, input.projectKey, "plan:manage");
  await assertOrgMembers(ctx.actor.organizationId, [input.assigneeId]);
  const p = await findPlan(ctx, project.id, input.key);
  const cases = await caseIdsByKey(ctx, project.id, input.testCaseKeys);
  const organizationId = ctx.actor.organizationId;
  const maxPos = await ctx.db.testPlanCase.aggregate({ where: { testPlanId: p.id }, _max: { position: true } });
  await ctx.db.$transaction(async (tx) => {
    await tx.testPlanCase.createMany({
      data: cases.map((c, i) => ({
        organizationId,
        testPlanId: p.id,
        testCaseId: c.id,
        assigneeId: input.assigneeId ?? null,
        position: (maxPos._max.position ?? -1) + 1 + i,
      })),
      skipDuplicates: true,
    });
    if (input.assigneeId !== undefined) {
      await tx.testPlanCase.updateMany({
        where: { testPlanId: p.id, testCaseId: { in: cases.map((c) => c.id) } },
        data: { assigneeId: input.assigneeId },
      });
    }
  });
  if (input.assigneeId) {
    await notify(ctx.db, ctx, {
      userId: input.assigneeId,
      type: "ASSIGNMENT",
      title: `${cases.length} test case(s) assigned to you in ${p.key}`,
      body: p.name,
      href: `/test-plans?project=${project.key}&key=${p.key}`,
      entityType: "TestPlan",
      entityId: p.id,
    });
  }
  await logActivity(ctx.db, ctx, {
    action: "plan.cases_added",
    entityType: "TestPlan",
    entityId: p.id,
    entityKey: p.key,
    projectId: project.id,
    metadata: { count: cases.length, assigneeId: input.assigneeId },
  });
  return { key: p.key, count: cases.length };
}

export async function removePlanCases(ctx: ServiceContext, input: PlanCasesInput) {
  const { project } = await requireProject(ctx, input.projectKey, "plan:manage");
  const p = await findPlan(ctx, project.id, input.key);
  const cases = await caseIdsByKey(ctx, project.id, input.testCaseKeys);
  const res = await ctx.db.testPlanCase.deleteMany({
    where: { testPlanId: p.id, testCaseId: { in: cases.map((c) => c.id) } },
  });
  await logActivity(ctx.db, ctx, {
    action: "plan.cases_removed",
    entityType: "TestPlan",
    entityId: p.id,
    entityKey: p.key,
    projectId: project.id,
    metadata: { count: res.count },
  });
  return { key: p.key, removed: res.count };
}
