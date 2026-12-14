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
import { latestExecutions } from "@/modules/test-cases/repository";
import type { CreateRequirementInput, LinkTestCasesInput, UpdateRequirementInput } from "./schemas";

async function findRequirement(ctx: ServiceContext, projectId: string, key: string) {
  const r = await ctx.db.requirement.findFirst({ where: { projectId, key, deletedAt: null } });
  if (!r) throw new NotFoundError("Requirement");
  return r;
}

function criteriaOf(v: { acceptanceCriteria: unknown } | undefined): string[] {
  return Array.isArray(v?.acceptanceCriteria) ? (v.acceptanceCriteria as string[]) : [];
}

export async function listRequirements(ctx: ServiceContext, projectKey: string, params: ListParams = {}) {
  const { project } = await requireProject(ctx, projectKey, "requirement:view");
  const f = params.filters ?? {};
  const where: Prisma.RequirementWhereInput = { projectId: project.id, deletedAt: null };
  if (filterList(f.status)) where.status = { in: filterList(f.status) as never };
  if (filterList(f.type)) where.type = { in: filterList(f.type) as never };
  if (filterList(f.priority)) where.priority = { in: filterList(f.priority) as never };
  if (filterList(f.module)) where.module = { in: filterList(f.module) };
  if (typeof f.ownerId === "string") where.ownerId = f.ownerId;
  if (params.q) {
    where.OR = [
      { title: { contains: params.q, mode: "insensitive" } },
      { key: { contains: params.q, mode: "insensitive" } },
    ];
  }
  const { skip, take } = pageWindow(params);
  const orderBy = orderByFrom(
    params.sort,
    ["key", "number", "title", "priority", "status", "updatedAt", "createdAt"],
    [{ number: "desc" }],
  );
  const [rows, total] = await Promise.all([
    ctx.db.requirement.findMany({
      where,
      orderBy,
      skip,
      take,
      include: {
        versions: { orderBy: { version: "desc" }, take: 1, select: { acceptanceCriteria: true } },
        testCases: { select: { testCaseId: true } },
      },
    }),
    ctx.db.requirement.count({ where }),
  ]);
  const caseIds = rows.flatMap((r) => r.testCases.map((t) => t.testCaseId));
  const last = await latestExecutions(ctx.db, caseIds);
  const refs = await userRefs(rows.map((r) => r.ownerId));
  const items = rows.map((r) => {
    const linked = r.testCases.length;
    const passing = r.testCases.filter((t) => last.get(t.testCaseId)?.status === "PASSED").length;
    return {
      id: r.id,
      key: r.key,
      title: r.title,
      type: r.type,
      status: r.status,
      priority: r.priority,
      module: r.module,
      owner: r.ownerId ? refs.get(r.ownerId) ?? null : null,
      criteriaCount: criteriaOf(r.versions[0]).length,
      linkedCases: linked,
      coverage: linked ? Math.round((passing / linked) * 100) : 0,
      aiQualityScore: r.aiQualityScore,
      version: r.currentVersion,
      updatedAt: r.updatedAt,
    };
  });
  return toPage(items, total, skip, take);
}

export async function getRequirement(ctx: ServiceContext, projectKey: string, key: string) {
  const { project, projectRole } = await requireProject(ctx, projectKey, "requirement:view");
  const r = await ctx.db.requirement.findFirst({
    where: { projectId: project.id, key, deletedAt: null },
    include: {
      versions: { orderBy: { version: "desc" } },
      parent: { select: { key: true, title: true } },
      children: { where: { deletedAt: null }, select: { key: true, title: true, status: true } },
      testCases: {
        where: { testCase: { deletedAt: null } },
        select: {
          testCase: { select: { id: true, key: true, title: true, priority: true, status: true, needsReview: true } },
        },
      },
      defects: {
        where: { deletedAt: null },
        select: { key: true, title: true, severity: true, status: true },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!r) throw new NotFoundError("Requirement");
  const current = r.versions[0];
  const last = await latestExecutions(ctx.db, r.testCases.map((t) => t.testCase.id));
  const refs = await userRefs([r.ownerId, r.createdById, ...r.versions.map((v) => v.createdById)]);
  return {
    id: r.id,
    key: r.key,
    title: r.title,
    description: current?.description ?? null,
    acceptanceCriteria: criteriaOf(current),
    type: r.type,
    status: r.status,
    priority: r.priority,
    module: r.module,
    externalRef: r.externalRef,
    aiQualityScore: r.aiQualityScore,
    owner: r.ownerId ? refs.get(r.ownerId) ?? null : null,
    parent: r.parent,
    children: r.children,
    version: r.currentVersion,
    versions: r.versions.map((v) => ({
      version: v.version,
      title: v.title,
      changeNote: v.changeNote,
      createdBy: v.createdById ? refs.get(v.createdById) ?? null : null,
      createdAt: v.createdAt,
    })),
    testCases: r.testCases.map(({ testCase: t }) => ({
      key: t.key,
      title: t.title,
      priority: t.priority,
      status: t.status,
      needsReview: t.needsReview,
      lastRun: last.get(t.id)?.status ?? null,
    })),
    defects: r.defects,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    can: canMap(ctx, ["requirement:edit", "requirement:delete", "ai:generate_tests", "ai:quality_check"], projectRole),
  };
}

export async function createRequirement(ctx: ServiceContext, input: CreateRequirementInput) {
  const { project } = await requireProject(ctx, input.projectKey, "requirement:edit");
  await assertOrgMembers(ctx.actor.organizationId, [input.ownerId]);
  const parent = input.parentKey ? await findRequirement(ctx, project.id, input.parentKey) : null;
  const organizationId = ctx.actor.organizationId;
  const req = await ctx.db.$transaction(async (tx) => {
    const { number, key } = await nextKey(tx, project, "REQUIREMENT");
    return tx.requirement.create({
      data: {
        organizationId,
        projectId: project.id,
        key,
        number,
        title: input.title,
        type: input.type,
        status: input.status,
        priority: input.priority,
        module: input.module,
        ownerId: input.ownerId,
        parentId: parent?.id,
        externalRef: input.externalRef,
        createdById: ctx.actor.userId,
        versions: {
          // organizationId comes from the composite relation to the parent.
          create: {
            version: 1,
            title: input.title,
            description: input.description,
            acceptanceCriteria: input.acceptanceCriteria,
            createdById: ctx.actor.userId,
          },
        },
      },
    });
  });
  await logActivity(ctx.db, ctx, {
    action: "requirement.created",
    entityType: "Requirement",
    entityId: req.id,
    entityKey: req.key,
    projectId: project.id,
    summary: req.title,
  });
  await notify(ctx.db, ctx, {
    userId: input.ownerId,
    type: "ASSIGNMENT",
    title: `You own ${req.key}`,
    body: req.title,
    href: `/requirements?project=${project.key}&key=${req.key}`,
    entityType: "Requirement",
    entityId: req.id,
  });
  return { id: req.id, key: req.key, title: req.title };
}

/**
 * Metadata changes update in place. Content changes (title, description, criteria)
 * create a new version and flag linked test cases for review.
 */
export async function updateRequirement(ctx: ServiceContext, input: UpdateRequirementInput) {
  const { project } = await requireProject(ctx, input.projectKey, "requirement:edit");
  await assertOrgMembers(ctx.actor.organizationId, [input.ownerId]);
  const r = await findRequirement(ctx, project.id, input.key);
  const current = await ctx.db.requirementVersion.findFirstOrThrow({
    where: { requirementId: r.id, version: r.currentVersion },
  });
  const contentChanged =
    (input.title !== undefined && input.title !== current.title) ||
    (input.description !== undefined && input.description !== current.description) ||
    (input.acceptanceCriteria !== undefined &&
      JSON.stringify(input.acceptanceCriteria) !== JSON.stringify(current.acceptanceCriteria));

  const updated = await ctx.db.$transaction(async (tx) => {
    let version = r.currentVersion;
    if (contentChanged) {
      version += 1;
      await tx.requirementVersion.create({
        data: {
          organizationId: ctx.actor.organizationId,
          requirementId: r.id,
          version,
          title: input.title ?? current.title,
          description: input.description !== undefined ? input.description : current.description,
          acceptanceCriteria: (input.acceptanceCriteria ?? current.acceptanceCriteria) as Prisma.InputJsonValue,
          changeNote: input.changeNote,
          createdById: ctx.actor.userId,
        },
      });
      await tx.testCase.updateMany({
        where: { requirements: { some: { requirementId: r.id } }, deletedAt: null },
        data: { needsReview: true },
      });
    }
    return tx.requirement.update({
      where: { id: r.id },
      data: {
        title: input.title,
        type: input.type,
        status: input.status,
        priority: input.priority,
        module: input.module,
        ownerId: input.ownerId,
        externalRef: input.externalRef,
        currentVersion: version,
      },
    });
  });
  await logActivity(ctx.db, ctx, {
    action: contentChanged ? "requirement.revised" : "requirement.updated",
    entityType: "Requirement",
    entityId: r.id,
    entityKey: r.key,
    projectId: project.id,
    summary: updated.title,
    metadata: { version: updated.currentVersion },
  });
  return { id: updated.id, key: updated.key, version: updated.currentVersion, newVersion: contentChanged };
}

export async function deleteRequirement(ctx: ServiceContext, projectKey: string, key: string) {
  const { project } = await requireProject(ctx, projectKey, "requirement:delete");
  const r = await findRequirement(ctx, project.id, key);
  await ctx.db.requirement.update({ where: { id: r.id }, data: { deletedAt: new Date() } });
  await logActivity(ctx.db, ctx, {
    action: "requirement.deleted",
    entityType: "Requirement",
    entityId: r.id,
    entityKey: r.key,
    projectId: project.id,
  });
}

export async function linkTestCases(ctx: ServiceContext, input: LinkTestCasesInput, unlink = false) {
  const { project } = await requireProject(ctx, input.projectKey, "requirement:edit");
  const r = await findRequirement(ctx, project.id, input.key);
  const cases = await ctx.db.testCase.findMany({
    where: { projectId: project.id, key: { in: input.testCaseKeys }, deletedAt: null },
    select: { id: true },
  });
  if (cases.length !== new Set(input.testCaseKeys).size) {
    throw new ValidationError("Some test cases were not found in this project.");
  }
  if (unlink) {
    await ctx.db.requirementTestCase.deleteMany({
      where: { requirementId: r.id, testCaseId: { in: cases.map((c) => c.id) } },
    });
  } else {
    await ctx.db.requirementTestCase.createMany({
      data: cases.map((c) => ({
        organizationId: ctx.actor.organizationId,
        requirementId: r.id,
        testCaseId: c.id,
      })),
      skipDuplicates: true,
    });
  }
  await logActivity(ctx.db, ctx, {
    action: unlink ? "requirement.cases_unlinked" : "requirement.cases_linked",
    entityType: "Requirement",
    entityId: r.id,
    entityKey: r.key,
    projectId: project.id,
    metadata: { testCaseKeys: input.testCaseKeys },
  });
  return { key: r.key, linked: unlink ? 0 : cases.length };
}
