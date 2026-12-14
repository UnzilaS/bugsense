import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { ServiceContext } from "@/server/auth/session";
import { canMap, requireProject } from "@/server/auth/authorize";
import { logActivity } from "@/server/activity";
import { nextKey } from "@/server/db/keys";
import { filterList, orderByFrom, pageWindow, toPage } from "@/server/db/pagination";
import type { TenantTx } from "@/server/db/tenant";
import { assertOrgMembers, userRefs } from "@/server/users";
import { NotFoundError, ValidationError } from "@/core/errors";
import type { ListParams } from "@/shared/types";
import { latestExecutions, versionWithSteps } from "./repository";
import type { CreateTestCaseInput, TestStepInput, UpdateTestCaseInput } from "./schemas";

async function findCase(ctx: ServiceContext, projectId: string, key: string) {
  const c = await ctx.db.testCase.findFirst({ where: { projectId, key, deletedAt: null } });
  if (!c) throw new NotFoundError("Test case");
  return c;
}

async function requirementIds(ctx: ServiceContext, projectId: string, keys: string[]) {
  if (!keys.length) return [];
  const reqs = await ctx.db.requirement.findMany({
    where: { projectId, key: { in: keys }, deletedAt: null },
    select: { id: true },
  });
  if (reqs.length !== new Set(keys).size) throw new ValidationError("Some requirements were not found.");
  return reqs.map((r) => r.id);
}

/**
 * Create a test case (version 1, its steps and requirement links) inside a transaction.
 * Shared with AI acceptance, which creates cases from accepted drafts.
 */
export async function insertTestCase(
  tx: TenantTx,
  ctx: ServiceContext,
  project: { id: string; key: string; organizationId: string },
  input: Omit<CreateTestCaseInput, "projectKey" | "requirementKeys"> & {
    requirementIds: string[];
    source?: "MANUAL" | "AI" | "IMPORT";
    aiGenerationId?: string;
  },
) {
  const organizationId = ctx.actor.organizationId;
  const { number, key } = await nextKey(tx, project, "TEST_CASE");
  const tc = await tx.testCase.create({
    data: {
      organizationId,
      projectId: project.id,
      key,
      number,
      title: input.title,
      type: input.type,
      priority: input.priority,
      status: input.status,
      automation: input.automation,
      source: input.source ?? "MANUAL",
      module: input.module,
      folder: input.folder,
      tags: input.tags,
      ownerId: input.ownerId ?? ctx.actor.userId,
      isRegression: input.isRegression,
      createdById: ctx.actor.userId,
    },
  });
  await createVersion(tx, ctx, tc.id, 1, input, input.aiGenerationId);
  if (input.requirementIds.length) {
    await tx.requirementTestCase.createMany({
      data: input.requirementIds.map((requirementId) => ({ organizationId, requirementId, testCaseId: tc.id })),
      skipDuplicates: true,
    });
  }
  return tc;
}

async function createVersion(
  tx: TenantTx,
  ctx: ServiceContext,
  testCaseId: string,
  version: number,
  content: {
    title: string;
    preconditions?: string | null;
    testData?: string | null;
    estimatedMinutes?: number | null;
    steps: TestStepInput[];
    changeNote?: string;
  },
  aiGenerationId?: string,
) {
  return tx.testCaseVersion.create({
    data: {
      organizationId: ctx.actor.organizationId,
      testCaseId,
      version,
      title: content.title,
      preconditions: content.preconditions,
      testData: content.testData,
      estimatedMinutes: content.estimatedMinutes,
      changeNote: content.changeNote,
      aiGenerationId,
      createdById: ctx.actor.userId,
      steps: {
        create: content.steps.map((s, i) => ({
          position: i + 1,
          action: s.action,
          expectedResult: s.expectedResult,
          testData: s.testData,
        })),
      },
    },
  });
}

export async function listTestCases(ctx: ServiceContext, projectKey: string, params: ListParams = {}) {
  const { project } = await requireProject(ctx, projectKey, "testcase:view");
  const f = params.filters ?? {};
  const where: Prisma.TestCaseWhereInput = { projectId: project.id, deletedAt: null };
  if (filterList(f.status)) where.status = { in: filterList(f.status) as never };
  if (filterList(f.type)) where.type = { in: filterList(f.type) as never };
  if (filterList(f.priority)) where.priority = { in: filterList(f.priority) as never };
  if (filterList(f.automation)) where.automation = { in: filterList(f.automation) as never };
  if (filterList(f.source)) where.source = { in: filterList(f.source) as never };
  if (filterList(f.module)) where.module = { in: filterList(f.module) };
  if (filterList(f.folder)) where.folder = { in: filterList(f.folder) };
  if (filterList(f.tag)) where.tags = { hasSome: filterList(f.tag) };
  if (f.isRegression === "true") where.isRegression = true;
  if (f.needsReview === "true") where.needsReview = true;
  if (typeof f.ownerId === "string") where.ownerId = f.ownerId;
  if (typeof f.requirementKey === "string") {
    where.requirements = { some: { requirement: { key: f.requirementKey.toUpperCase() } } };
  }
  if (params.q) {
    where.OR = [
      { title: { contains: params.q, mode: "insensitive" } },
      { key: { contains: params.q, mode: "insensitive" } },
    ];
  }
  const { skip, take } = pageWindow(params);
  const orderBy = orderByFrom(
    params.sort,
    ["key", "number", "title", "priority", "status", "type", "updatedAt", "createdAt"],
    [{ number: "desc" }],
  );
  const [rows, total] = await Promise.all([
    ctx.db.testCase.findMany({
      where,
      orderBy,
      skip,
      take,
      include: { requirements: { select: { requirement: { select: { key: true } } } } },
    }),
    ctx.db.testCase.count({ where }),
  ]);
  const last = await latestExecutions(ctx.db, rows.map((r) => r.id));
  const refs = await userRefs(rows.map((r) => r.ownerId));
  const items = rows.map((c) => ({
    id: c.id,
    key: c.key,
    title: c.title,
    type: c.type,
    priority: c.priority,
    status: c.status,
    automation: c.automation,
    source: c.source,
    module: c.module,
    folder: c.folder,
    tags: c.tags,
    owner: c.ownerId ? refs.get(c.ownerId) ?? null : null,
    requirementKeys: c.requirements.map((r) => r.requirement.key),
    lastRun: last.get(c.id)?.status ?? null,
    lastRunAt: last.get(c.id)?.executedAt ?? null,
    isRegression: c.isRegression,
    needsReview: c.needsReview,
    version: c.currentVersion,
    updatedAt: c.updatedAt,
  }));
  return toPage(items, total, skip, take);
}

export async function getTestCase(ctx: ServiceContext, projectKey: string, key: string) {
  const { project, projectRole } = await requireProject(ctx, projectKey, "testcase:view");
  const c = await ctx.db.testCase.findFirst({
    where: { projectId: project.id, key, deletedAt: null },
    include: {
      requirements: { select: { requirement: { select: { key: true, title: true, status: true } } } },
      versions: {
        orderBy: { version: "desc" },
        select: { version: true, title: true, changeNote: true, createdById: true, createdAt: true },
      },
      executions: {
        where: { executedAt: { not: null } },
        orderBy: { executedAt: "desc" },
        take: 20,
        select: {
          id: true,
          status: true,
          executedAt: true,
          durationSec: true,
          executedById: true,
          testRun: { select: { id: true, name: true, environment: true } },
        },
      },
      defects: {
        where: { deletedAt: null },
        select: { key: true, title: true, severity: true, status: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!c) throw new NotFoundError("Test case");
  const current = await versionWithSteps(ctx.db, c.id, c.currentVersion);
  const refs = await userRefs([
    c.ownerId,
    ...c.versions.map((v) => v.createdById),
    ...c.executions.map((e) => e.executedById),
  ]);
  const durations = c.executions.map((e) => e.durationSec).filter((d): d is number => d !== null);
  const statuses = c.executions.slice(0, 10).map((e) => e.status);
  return {
    id: c.id,
    key: c.key,
    title: c.title,
    type: c.type,
    priority: c.priority,
    status: c.status,
    automation: c.automation,
    source: c.source,
    module: c.module,
    folder: c.folder,
    tags: c.tags,
    owner: c.ownerId ? refs.get(c.ownerId) ?? null : null,
    isRegression: c.isRegression,
    needsReview: c.needsReview,
    version: c.currentVersion,
    preconditions: current?.preconditions ?? null,
    testData: current?.testData ?? null,
    estimatedMinutes: current?.estimatedMinutes ?? null,
    steps: (current?.steps ?? []).map((s) => ({
      id: s.id,
      position: s.position,
      action: s.action,
      expectedResult: s.expectedResult,
      testData: s.testData,
    })),
    requirements: c.requirements.map((r) => r.requirement),
    versions: c.versions.map((v) => ({
      version: v.version,
      title: v.title,
      changeNote: v.changeNote,
      createdBy: v.createdById ? refs.get(v.createdById) ?? null : null,
      createdAt: v.createdAt,
    })),
    history: c.executions.map((e) => ({
      executionId: e.id,
      status: e.status,
      executedAt: e.executedAt,
      durationSec: e.durationSec,
      executedBy: e.executedById ? refs.get(e.executedById) ?? null : null,
      run: e.testRun,
    })),
    defects: c.defects,
    avgDurationSec: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
    flaky: statuses.includes("PASSED") && statuses.includes("FAILED"),
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    can: canMap(ctx, ["testcase:edit", "testcase:delete", "execution:execute", "defect:create"], projectRole),
  };
}

export async function createTestCase(ctx: ServiceContext, input: CreateTestCaseInput) {
  const { project } = await requireProject(ctx, input.projectKey, "testcase:edit");
  await assertOrgMembers(ctx.actor.organizationId, [input.ownerId]);
  const reqIds = await requirementIds(ctx, project.id, input.requirementKeys);
  const tc = await ctx.db.$transaction((tx) => insertTestCase(tx, ctx, project, { ...input, requirementIds: reqIds }));
  await logActivity(ctx.db, ctx, {
    action: "testcase.created",
    entityType: "TestCase",
    entityId: tc.id,
    entityKey: tc.key,
    projectId: project.id,
    summary: tc.title,
  });
  return { id: tc.id, key: tc.key, title: tc.title };
}

/** Content changes (title, preconditions, test data, steps) create a new version. */
export async function updateTestCase(ctx: ServiceContext, input: UpdateTestCaseInput) {
  const { project } = await requireProject(ctx, input.projectKey, "testcase:edit");
  await assertOrgMembers(ctx.actor.organizationId, [input.ownerId]);
  const c = await findCase(ctx, project.id, input.key);
  const current = await versionWithSteps(ctx.db, c.id, c.currentVersion);
  if (!current) throw new NotFoundError("Test case version");
  const currentSteps = current.steps.map((s) => ({
    action: s.action,
    expectedResult: s.expectedResult,
    testData: s.testData,
  }));
  const contentChanged =
    (input.title !== undefined && input.title !== current.title) ||
    (input.preconditions !== undefined && input.preconditions !== current.preconditions) ||
    (input.testData !== undefined && input.testData !== current.testData) ||
    (input.estimatedMinutes !== undefined && input.estimatedMinutes !== current.estimatedMinutes) ||
    (input.steps !== undefined &&
      JSON.stringify(input.steps.map((s) => ({ ...s, testData: s.testData ?? null }))) !==
        JSON.stringify(currentSteps));

  const updated = await ctx.db.$transaction(async (tx) => {
    let version = c.currentVersion;
    if (contentChanged) {
      version += 1;
      await createVersion(tx, ctx, c.id, version, {
        title: input.title ?? current.title,
        preconditions: input.preconditions !== undefined ? input.preconditions : current.preconditions,
        testData: input.testData !== undefined ? input.testData : current.testData,
        estimatedMinutes:
          input.estimatedMinutes !== undefined ? input.estimatedMinutes : current.estimatedMinutes,
        steps: input.steps ?? currentSteps,
        changeNote: input.changeNote,
      });
    }
    return tx.testCase.update({
      where: { id: c.id },
      data: {
        title: input.title,
        type: input.type,
        priority: input.priority,
        status: input.status,
        automation: input.automation,
        module: input.module,
        folder: input.folder,
        tags: input.tags,
        ownerId: input.ownerId,
        isRegression: input.isRegression,
        // A new version clears the review flag unless the caller says otherwise.
        needsReview: input.needsReview ?? (contentChanged ? false : undefined),
        currentVersion: version,
      },
    });
  });
  await logActivity(ctx.db, ctx, {
    action: contentChanged ? "testcase.revised" : "testcase.updated",
    entityType: "TestCase",
    entityId: c.id,
    entityKey: c.key,
    projectId: project.id,
    summary: updated.title,
    metadata: { version: updated.currentVersion },
  });
  return { id: updated.id, key: updated.key, version: updated.currentVersion, newVersion: contentChanged };
}

export async function deleteTestCase(ctx: ServiceContext, projectKey: string, key: string) {
  const { project } = await requireProject(ctx, projectKey, "testcase:delete");
  const c = await findCase(ctx, project.id, key);
  await ctx.db.testCase.update({ where: { id: c.id }, data: { deletedAt: new Date() } });
  await logActivity(ctx.db, ctx, {
    action: "testcase.deleted",
    entityType: "TestCase",
    entityId: c.id,
    entityKey: c.key,
    projectId: project.id,
  });
}
