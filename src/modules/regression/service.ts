import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { ServiceContext } from "@/server/auth/session";
import { canMap, requireProject } from "@/server/auth/authorize";
import { logActivity } from "@/server/activity";
import { orderByFrom, pageWindow, toPage } from "@/server/db/pagination";
import { assertOrgMembers, userRefs } from "@/server/users";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors";
import type { ListParams } from "@/shared/types";
import type { CreateSuiteInput, SuiteCasesInput, SuiteRule, UpdateSuiteInput } from "./schemas";

function ruleWhere(projectId: string, rule: SuiteRule): Prisma.TestCaseWhereInput {
  const where: Prisma.TestCaseWhereInput = { projectId, deletedAt: null, status: { not: "DEPRECATED" } };
  if (rule.priority?.length) where.priority = { in: rule.priority };
  if (rule.type?.length) where.type = { in: rule.type };
  if (rule.modules?.length) where.module = { in: rule.modules };
  if (rule.tags?.length) where.tags = { hasSome: rule.tags };
  if (rule.regressionOnly) where.isRegression = true;
  return where;
}

async function findSuite(ctx: ServiceContext, projectId: string, suiteId: string) {
  const s = await ctx.db.regressionSuite.findFirst({ where: { id: suiteId, projectId, deletedAt: null } });
  if (!s) throw new NotFoundError("Regression suite");
  return s;
}

async function casesByKey(ctx: ServiceContext, projectId: string, keys: string[]) {
  if (!keys.length) return [];
  const rows = await ctx.db.testCase.findMany({
    where: { projectId, key: { in: keys }, deletedAt: null },
    select: { id: true },
  });
  if (rows.length !== new Set(keys).size) throw new ValidationError("Some test cases were not found.");
  return rows;
}

/** Pass rate, last run and trend from the suite's runs. */
async function suiteStats(ctx: ServiceContext, suiteIds: string[]) {
  const runs = await ctx.db.testRun.findMany({
    where: { regressionSuiteId: { in: suiteIds } },
    orderBy: { createdAt: "desc" },
    select: { id: true, regressionSuiteId: true, createdAt: true, startedAt: true, completedAt: true },
  });
  const grouped = await ctx.db.testExecution.groupBy({
    by: ["testRunId", "status"],
    where: { testRunId: { in: runs.map((r) => r.id) } },
    _count: { _all: true },
  });
  const rate = (runId: string) => {
    const g = grouped.filter((x) => x.testRunId === runId);
    const done = g.filter((x) => ["PASSED", "FAILED", "BLOCKED"].includes(x.status)).reduce((a, x) => a + x._count._all, 0);
    const passed = g.find((x) => x.status === "PASSED")?._count._all ?? 0;
    return done ? Math.round((passed / done) * 1000) / 10 : null;
  };
  const out = new Map<string, { lastRunAt: Date | null; passRate: number | null; trend: number[]; status: string }>();
  for (const id of suiteIds) {
    const mine = runs.filter((r) => r.regressionSuiteId === id);
    const trend = mine.slice(0, 10).map((r) => rate(r.id)).filter((x): x is number => x !== null).reverse();
    const last = trend.at(-1) ?? null;
    const flaky = trend.length >= 3 && Math.max(...trend) - Math.min(...trend) > 15;
    out.set(id, {
      lastRunAt: mine[0]?.createdAt ?? null,
      passRate: last,
      trend,
      status: last === null ? "healthy" : last < 80 ? "failing" : flaky ? "flaky" : "healthy",
    });
  }
  return out;
}

export async function listSuites(ctx: ServiceContext, projectKey: string, params: ListParams = {}) {
  const { project } = await requireProject(ctx, projectKey, "regression:view");
  const where: Prisma.RegressionSuiteWhereInput = { projectId: project.id, deletedAt: null };
  if (params.q) where.name = { contains: params.q, mode: "insensitive" };
  const { skip, take } = pageWindow(params);
  const orderBy = orderByFrom(params.sort, ["name", "createdAt", "updatedAt"], [{ name: "asc" }]);
  const [rows, total] = await Promise.all([
    ctx.db.regressionSuite.findMany({ where, orderBy, skip, take, include: { _count: { select: { cases: true } } } }),
    ctx.db.regressionSuite.count({ where }),
  ]);
  const stats = await suiteStats(ctx, rows.map((r) => r.id));
  const refs = await userRefs(rows.map((r) => r.ownerId));
  const items = rows.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    kind: s.kind,
    caseCount: s._count.cases,
    owner: s.ownerId ? refs.get(s.ownerId) ?? null : null,
    ...stats.get(s.id)!,
    updatedAt: s.updatedAt,
  }));
  return toPage(items, total, skip, take);
}

export async function getSuite(ctx: ServiceContext, projectKey: string, suiteId: string) {
  const { project, projectRole } = await requireProject(ctx, projectKey, "regression:view");
  const s = await ctx.db.regressionSuite.findFirst({
    where: { id: suiteId, projectId: project.id, deletedAt: null },
    include: {
      cases: {
        where: { testCase: { deletedAt: null } },
        orderBy: [{ riskScore: "desc" }, { position: "asc" }],
        include: { testCase: { select: { key: true, title: true, priority: true, module: true, automation: true } } },
      },
      runs: { orderBy: { createdAt: "desc" }, take: 10, select: { id: true, name: true, status: true, createdAt: true } },
    },
  });
  if (!s) throw new NotFoundError("Regression suite");
  const stats = (await suiteStats(ctx, [s.id])).get(s.id)!;
  const refs = await userRefs([s.ownerId]);
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    kind: s.kind,
    rule: s.rule,
    owner: s.ownerId ? refs.get(s.ownerId) ?? null : null,
    ...stats,
    cases: s.cases.map((c) => ({ ...c.testCase, reason: c.reason, riskScore: c.riskScore })),
    runs: s.runs,
    can: canMap(ctx, ["regression:manage", "plan:manage"], projectRole),
  };
}

export async function createSuite(ctx: ServiceContext, input: CreateSuiteInput) {
  const { project } = await requireProject(ctx, input.projectKey, "regression:manage");
  await assertOrgMembers(ctx.actor.organizationId, [input.ownerId]);
  if (input.kind === "RULE_BASED" && !input.rule) throw new ValidationError("A rule-based suite needs a rule.");
  const exists = await ctx.db.regressionSuite.findFirst({
    where: { projectId: project.id, name: input.name },
    select: { id: true },
  });
  if (exists) throw new ConflictError("A suite with this name already exists.");
  const organizationId = ctx.actor.organizationId;
  const manual = await casesByKey(ctx, project.id, input.testCaseKeys);
  const ruled =
    input.kind === "RULE_BASED" && input.rule
      ? await ctx.db.testCase.findMany({ where: ruleWhere(project.id, input.rule), select: { id: true } })
      : [];
  const caseIds = [...new Set([...manual, ...ruled].map((c) => c.id))];
  const suite = await ctx.db.$transaction(async (tx) => {
    const s = await tx.regressionSuite.create({
      data: {
        organizationId,
        projectId: project.id,
        name: input.name,
        description: input.description,
        kind: input.kind,
        rule: input.rule,
        ownerId: input.ownerId ?? ctx.actor.userId,
        createdById: ctx.actor.userId,
      },
    });
    if (caseIds.length) {
      await tx.regressionSuiteCase.createMany({
        data: caseIds.map((testCaseId, i) => ({
          organizationId,
          regressionSuiteId: s.id,
          testCaseId,
          position: i,
          addedById: ctx.actor.userId,
        })),
      });
    }
    return s;
  });
  await logActivity(ctx.db, ctx, {
    action: "regression.suite_created",
    entityType: "RegressionSuite",
    entityId: suite.id,
    projectId: project.id,
    summary: suite.name,
    metadata: { cases: caseIds.length },
  });
  return { id: suite.id, name: suite.name, caseCount: caseIds.length };
}

export async function updateSuite(ctx: ServiceContext, input: UpdateSuiteInput) {
  const { project } = await requireProject(ctx, input.projectKey, "regression:manage");
  await assertOrgMembers(ctx.actor.organizationId, [input.ownerId]);
  const s = await findSuite(ctx, project.id, input.suiteId);
  const updated = await ctx.db.regressionSuite.update({
    where: { id: s.id },
    data: {
      name: input.name,
      description: input.description,
      rule: input.rule === null ? undefined : input.rule,
      ownerId: input.ownerId,
    },
  });
  await logActivity(ctx.db, ctx, {
    action: "regression.suite_updated",
    entityType: "RegressionSuite",
    entityId: s.id,
    projectId: project.id,
    summary: updated.name,
  });
  return { id: updated.id, name: updated.name };
}

/** Re-evaluate a rule-based suite's rule and add newly matching cases. */
export async function refreshSuite(ctx: ServiceContext, projectKey: string, suiteId: string) {
  const { project } = await requireProject(ctx, projectKey, "regression:manage");
  const s = await findSuite(ctx, project.id, suiteId);
  if (s.kind !== "RULE_BASED" || !s.rule) throw new ValidationError("Only rule-based suites can be refreshed.");
  const matching = await ctx.db.testCase.findMany({ where: ruleWhere(project.id, s.rule as SuiteRule), select: { id: true } });
  const res = await ctx.db.regressionSuiteCase.createMany({
    data: matching.map((c) => ({
      organizationId: ctx.actor.organizationId,
      regressionSuiteId: s.id,
      testCaseId: c.id,
      reason: "Matched rule",
      addedById: ctx.actor.userId,
    })),
    skipDuplicates: true,
  });
  return { added: res.count };
}

export async function deleteSuite(ctx: ServiceContext, projectKey: string, suiteId: string) {
  const { project } = await requireProject(ctx, projectKey, "regression:manage");
  const s = await findSuite(ctx, project.id, suiteId);
  await ctx.db.regressionSuite.update({ where: { id: s.id }, data: { deletedAt: new Date() } });
  await logActivity(ctx.db, ctx, {
    action: "regression.suite_deleted",
    entityType: "RegressionSuite",
    entityId: s.id,
    projectId: project.id,
    summary: s.name,
  });
}

export async function addSuiteCases(ctx: ServiceContext, input: SuiteCasesInput) {
  const { project } = await requireProject(ctx, input.projectKey, "regression:manage");
  const s = await findSuite(ctx, project.id, input.suiteId);
  const cases = await casesByKey(ctx, project.id, input.testCaseKeys);
  const res = await ctx.db.regressionSuiteCase.createMany({
    data: cases.map((c) => ({
      organizationId: ctx.actor.organizationId,
      regressionSuiteId: s.id,
      testCaseId: c.id,
      reason: input.reason,
      addedById: ctx.actor.userId,
    })),
    skipDuplicates: true,
  });
  return { added: res.count };
}

export async function removeSuiteCases(ctx: ServiceContext, input: SuiteCasesInput) {
  const { project } = await requireProject(ctx, input.projectKey, "regression:manage");
  const s = await findSuite(ctx, project.id, input.suiteId);
  const cases = await casesByKey(ctx, project.id, input.testCaseKeys);
  const res = await ctx.db.regressionSuiteCase.deleteMany({
    where: { regressionSuiteId: s.id, testCaseId: { in: cases.map((c) => c.id) } },
  });
  return { removed: res.count };
}
