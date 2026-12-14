import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { ServiceContext } from "@/server/auth/session";
import { canMap, requireProject } from "@/server/auth/authorize";
import { logActivity, notify } from "@/server/activity";
import { nextKey } from "@/server/db/keys";
import { filterList, orderByFrom, pageWindow, toPage } from "@/server/db/pagination";
import { assertOrgMembers, userRefs } from "@/server/users";
import { ForbiddenError, NotFoundError, ValidationError } from "@/core/errors";
import { can } from "@/core/rbac/permissions";
import type { ListParams } from "@/shared/types";
import { canTransition, OPEN_STATUSES } from "./workflow";
import type { AddAttachmentInput, AddCommentInput, CreateDefectInput, UpdateDefectInput } from "./schemas";

async function findDefect(ctx: ServiceContext, projectId: string, key: string) {
  const d = await ctx.db.defect.findFirst({ where: { projectId, key, deletedAt: null } });
  if (!d) throw new NotFoundError("Defect");
  return d;
}

const defectHref = (projectKey: string, key: string) => `/defects/${key}?project=${projectKey}`;

export async function listDefects(ctx: ServiceContext, projectKey: string, params: ListParams = {}) {
  const { project } = await requireProject(ctx, projectKey, "defect:view");
  const f = params.filters ?? {};
  const where: Prisma.DefectWhereInput = { projectId: project.id, deletedAt: null };
  if (f.open === "true") where.status = { in: OPEN_STATUSES };
  if (filterList(f.status)) where.status = { in: filterList(f.status) as never };
  if (filterList(f.severity)) where.severity = { in: filterList(f.severity) as never };
  if (filterList(f.priority)) where.priority = { in: filterList(f.priority) as never };
  if (filterList(f.module)) where.module = { in: filterList(f.module) };
  if (filterList(f.label)) where.labels = { hasSome: filterList(f.label) };
  if (typeof f.assigneeId === "string") where.assigneeId = f.assigneeId === "none" ? null : f.assigneeId;
  if (typeof f.reporterId === "string") where.reporterId = f.reporterId;
  if (params.q) {
    where.OR = [
      { title: { contains: params.q, mode: "insensitive" } },
      { key: { contains: params.q, mode: "insensitive" } },
    ];
  }
  const { skip, take } = pageWindow(params);
  const orderBy = orderByFrom(
    params.sort,
    ["key", "number", "title", "severity", "priority", "status", "createdAt", "updatedAt"],
    [{ createdAt: "desc" }],
  );
  const [rows, total] = await Promise.all([
    ctx.db.defect.findMany({
      where,
      orderBy,
      skip,
      take,
      include: {
        testCase: { select: { key: true } },
        duplicateOf: { select: { key: true } },
        _count: { select: { comments: { where: { deletedAt: null } }, attachments: true } },
      },
    }),
    ctx.db.defect.count({ where }),
  ]);
  const refs = await userRefs(rows.flatMap((d) => [d.assigneeId, d.reporterId]));
  const now = Date.now();
  const items = rows.map((d) => ({
    id: d.id,
    key: d.key,
    title: d.title,
    severity: d.severity,
    priority: d.priority,
    status: d.status,
    module: d.module,
    environment: d.environment,
    labels: d.labels,
    assignee: d.assigneeId ? refs.get(d.assigneeId) ?? null : null,
    reporter: d.reporterId ? refs.get(d.reporterId) ?? null : null,
    linkedCaseKey: d.testCase?.key ?? null,
    duplicateOfKey: d.duplicateOf?.key ?? null,
    aiDrafted: d.aiDrafted,
    comments: d._count.comments,
    attachments: d._count.attachments,
    ageDays: Math.floor((now - d.createdAt.getTime()) / 86_400_000),
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  }));
  return toPage(items, total, skip, take);
}

export async function getDefect(ctx: ServiceContext, projectKey: string, key: string) {
  const { project, projectRole } = await requireProject(ctx, projectKey, "defect:view");
  const d = await ctx.db.defect.findFirst({
    where: { projectId: project.id, key, deletedAt: null },
    include: {
      testCase: { select: { key: true, title: true } },
      requirement: { select: { key: true, title: true } },
      testExecution: { select: { id: true, status: true, testRun: { select: { id: true, name: true } } } },
      duplicateOf: { select: { key: true, title: true } },
      duplicates: { where: { deletedAt: null }, select: { key: true, title: true } },
      comments: { where: { deletedAt: null }, orderBy: { createdAt: "asc" } },
      attachments: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!d) throw new NotFoundError("Defect");
  const history = await ctx.db.activityLog.findMany({
    where: { entityType: "Defect", entityId: d.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const refs = await userRefs([
    d.assigneeId,
    d.reporterId,
    ...d.comments.map((c) => c.authorId),
    ...d.attachments.map((a) => a.uploadedById),
    ...history.map((h) => h.actorId),
  ]);
  const isAssignee = d.assigneeId === ctx.actor.userId;
  const isReporter = d.reporterId === ctx.actor.userId;
  const triage = can({ orgRole: ctx.actor.orgRole, projectRole }, "defect:triage");
  return {
    id: d.id,
    key: d.key,
    title: d.title,
    description: d.description,
    stepsToReproduce: (d.stepsToReproduce as string[]) ?? [],
    expectedResult: d.expectedResult,
    actualResult: d.actualResult,
    severity: d.severity,
    priority: d.priority,
    status: d.status,
    module: d.module,
    environment: d.environment,
    foundInBuild: d.foundInBuild,
    fixedInBuild: d.fixedInBuild,
    labels: d.labels,
    aiDrafted: d.aiDrafted,
    assignee: d.assigneeId ? refs.get(d.assigneeId) ?? null : null,
    reporter: d.reporterId ? refs.get(d.reporterId) ?? null : null,
    testCase: d.testCase,
    requirement: d.requirement,
    execution: d.testExecution
      ? { id: d.testExecution.id, status: d.testExecution.status, run: d.testExecution.testRun }
      : null,
    duplicateOf: d.duplicateOf,
    duplicates: d.duplicates,
    comments: d.comments.map((c) => ({
      id: c.id,
      body: c.body,
      author: c.authorId ? refs.get(c.authorId) ?? null : null,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      mine: c.authorId === ctx.actor.userId,
    })),
    attachments: d.attachments.map((a) => ({
      id: a.id,
      fileName: a.fileName,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      uploadedBy: a.uploadedById ? refs.get(a.uploadedById) ?? null : null,
      createdAt: a.createdAt,
    })),
    history: history.map((h) => ({
      id: h.id,
      action: h.action,
      summary: h.summary,
      metadata: h.metadata,
      actor: h.actorId ? refs.get(h.actorId) ?? null : null,
      at: h.createdAt,
    })),
    resolvedAt: d.resolvedAt,
    closedAt: d.closedAt,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    can: {
      ...canMap(ctx, ["defect:triage", "defect:delete", "comment:create", "attachment:upload"], projectRole),
      "defect:create": can({ orgRole: ctx.actor.orgRole, projectRole }, "defect:create"),
      edit: triage || isAssignee || isReporter,
    },
  };
}

export async function createDefect(ctx: ServiceContext, input: CreateDefectInput) {
  const { project } = await requireProject(ctx, input.projectKey, "defect:create");
  await assertOrgMembers(ctx.actor.organizationId, [input.assigneeId]);

  let testExecutionId: string | undefined;
  let testCaseId: string | undefined;
  let requirementId: string | undefined;
  let environment = input.environment;
  let foundInBuild = input.foundInBuild;
  if (input.executionId) {
    const e = await ctx.db.testExecution.findFirst({
      where: { id: input.executionId, testRun: { projectId: project.id } },
      include: {
        testRun: { select: { environment: true, buildVersion: true } },
        testCase: { select: { id: true, requirements: { take: 1, select: { requirementId: true } } } },
      },
    });
    if (!e) throw new ValidationError("That execution was not found in this project.");
    testExecutionId = e.id;
    testCaseId = e.testCase.id;
    requirementId = e.testCase.requirements[0]?.requirementId;
    environment ??= e.testRun.environment ?? undefined;
    foundInBuild ??= e.testRun.buildVersion ?? undefined;
  }
  if (input.testCaseKey) {
    const c = await ctx.db.testCase.findFirst({
      where: { projectId: project.id, key: input.testCaseKey, deletedAt: null },
      select: { id: true },
    });
    if (!c) throw new ValidationError("That test case was not found.");
    testCaseId = c.id;
  }
  if (input.requirementKey) {
    const r = await ctx.db.requirement.findFirst({
      where: { projectId: project.id, key: input.requirementKey, deletedAt: null },
      select: { id: true },
    });
    if (!r) throw new ValidationError("That requirement was not found.");
    requirementId = r.id;
  }

  const defect = await ctx.db.$transaction(async (tx) => {
    const { number, key } = await nextKey(tx, project, "DEFECT");
    return tx.defect.create({
      data: {
        organizationId: ctx.actor.organizationId,
        projectId: project.id,
        key,
        number,
        title: input.title,
        description: input.description,
        stepsToReproduce: input.stepsToReproduce,
        expectedResult: input.expectedResult,
        actualResult: input.actualResult,
        severity: input.severity,
        priority: input.priority,
        status: input.assigneeId ? "TRIAGED" : "NEW",
        module: input.module,
        environment,
        foundInBuild,
        labels: input.labels,
        assigneeId: input.assigneeId,
        reporterId: ctx.actor.userId,
        testExecutionId,
        testCaseId,
        requirementId,
        aiDrafted: input.aiDrafted,
      },
    });
  });
  await logActivity(ctx.db, ctx, {
    action: "defect.created",
    entityType: "Defect",
    entityId: defect.id,
    entityKey: defect.key,
    projectId: project.id,
    summary: defect.title,
    metadata: { severity: defect.severity },
  });
  await notify(ctx.db, ctx, {
    userId: input.assigneeId,
    type: "DEFECT",
    title: `${defect.key} assigned to you`,
    body: defect.title,
    href: defectHref(project.key, defect.key),
    entityType: "Defect",
    entityId: defect.id,
  });
  return { id: defect.id, key: defect.key, title: defect.title, status: defect.status };
}

export async function updateDefect(ctx: ServiceContext, input: UpdateDefectInput) {
  const { project, projectRole } = await requireProject(ctx, input.projectKey, "defect:view");
  const d = await findDefect(ctx, project.id, input.key);
  const actor = { orgRole: ctx.actor.orgRole, projectRole };
  const canTriage = can(actor, "defect:triage");
  const isAssignee = d.assigneeId === ctx.actor.userId;
  const isReporter = d.reporterId === ctx.actor.userId;

  const triageFields = input.severity !== undefined || input.priority !== undefined || input.assigneeId !== undefined;
  if (triageFields && !canTriage) throw new ForbiddenError("Only a QA lead can change severity, priority or assignee.");
  const contentFields = (
    ["title", "description", "stepsToReproduce", "expectedResult", "actualResult", "module", "environment", "foundInBuild", "fixedInBuild", "labels"] as const
  ).some((k) => input[k] !== undefined);
  if (contentFields && !(canTriage || isAssignee || isReporter)) {
    throw new ForbiddenError("You can only edit defects you reported or are assigned to.");
  }
  let status = input.status;
  let duplicateOfId: string | null | undefined;
  if (input.duplicateOfKey !== undefined) {
    if (input.duplicateOfKey === null) duplicateOfId = null;
    else {
      const original = await findDefect(ctx, project.id, input.duplicateOfKey);
      if (original.id === d.id) throw new ValidationError("A defect cannot duplicate itself.");
      duplicateOfId = original.id;
      status ??= "DUPLICATE";
    }
  }
  if (status && !canTransition(d.status, status, { canTriage, projectRole, isAssignee })) {
    throw new ForbiddenError(`You cannot move this defect from ${d.status} to ${status}.`);
  }
  await assertOrgMembers(ctx.actor.organizationId, [input.assigneeId]);

  const now = new Date();
  const updated = await ctx.db.defect.update({
    where: { id: d.id },
    data: {
      title: input.title,
      description: input.description,
      stepsToReproduce: input.stepsToReproduce,
      expectedResult: input.expectedResult,
      actualResult: input.actualResult,
      severity: input.severity,
      priority: input.priority,
      status,
      module: input.module,
      environment: input.environment,
      foundInBuild: input.foundInBuild,
      fixedInBuild: input.fixedInBuild,
      labels: input.labels,
      assigneeId: input.assigneeId,
      duplicateOfId,
      resolvedAt: status === "RESOLVED" ? now : status === "REOPENED" ? null : undefined,
      closedAt:
        status && ["CLOSED", "VERIFIED", "WONT_FIX", "DUPLICATE"].includes(status)
          ? now
          : status === "REOPENED"
            ? null
            : undefined,
    },
  });
  await logActivity(ctx.db, ctx, {
    action: status && status !== d.status ? "defect.status_changed" : "defect.updated",
    entityType: "Defect",
    entityId: d.id,
    entityKey: d.key,
    projectId: project.id,
    summary: status && status !== d.status ? `${d.status} → ${status}` : updated.title,
    metadata: { from: d.status, to: status, fields: Object.keys(input).filter((k) => !["projectKey", "key"].includes(k)) },
  });
  if (input.assigneeId && input.assigneeId !== d.assigneeId) {
    await notify(ctx.db, ctx, {
      userId: input.assigneeId,
      type: "DEFECT",
      title: `${d.key} assigned to you`,
      body: updated.title,
      href: defectHref(project.key, d.key),
      entityType: "Defect",
      entityId: d.id,
    });
  }
  if (status && status !== d.status) {
    const watcher = status === "READY_FOR_RETEST" ? d.reporterId : d.assigneeId;
    await notify(ctx.db, ctx, {
      userId: watcher,
      type: "DEFECT",
      title: `${d.key} is now ${status.replaceAll("_", " ").toLowerCase()}`,
      body: updated.title,
      href: defectHref(project.key, d.key),
      entityType: "Defect",
      entityId: d.id,
    });
  }
  return { id: updated.id, key: updated.key, status: updated.status };
}

export async function deleteDefect(ctx: ServiceContext, projectKey: string, key: string) {
  const { project } = await requireProject(ctx, projectKey, "defect:delete");
  const d = await findDefect(ctx, project.id, key);
  await ctx.db.defect.update({ where: { id: d.id }, data: { deletedAt: new Date() } });
  await logActivity(ctx.db, ctx, {
    action: "defect.deleted",
    entityType: "Defect",
    entityId: d.id,
    entityKey: d.key,
    projectId: project.id,
  });
}

export async function addComment(ctx: ServiceContext, input: AddCommentInput) {
  const { project } = await requireProject(ctx, input.projectKey, "comment:create");
  const d = await findDefect(ctx, project.id, input.key);
  await assertOrgMembers(ctx.actor.organizationId, input.mentions);
  const c = await ctx.db.defectComment.create({
    data: {
      organizationId: ctx.actor.organizationId,
      defectId: d.id,
      authorId: ctx.actor.userId,
      body: input.body,
      mentions: input.mentions,
    },
  });
  await logActivity(ctx.db, ctx, {
    action: "defect.commented",
    entityType: "Defect",
    entityId: d.id,
    entityKey: d.key,
    projectId: project.id,
  });
  const recipients = new Set([...input.mentions, d.assigneeId, d.reporterId].filter(Boolean) as string[]);
  for (const userId of recipients) {
    await notify(ctx.db, ctx, {
      userId,
      type: input.mentions.includes(userId) ? "MENTION" : "DEFECT",
      title: `${ctx.actor.name} commented on ${d.key}`,
      body: input.body.slice(0, 200),
      href: defectHref(project.key, d.key),
      entityType: "Defect",
      entityId: d.id,
    });
  }
  return { id: c.id, createdAt: c.createdAt };
}

export async function deleteComment(ctx: ServiceContext, projectKey: string, key: string, commentId: string) {
  const { project, projectRole } = await requireProject(ctx, projectKey, "defect:view");
  const d = await findDefect(ctx, project.id, key);
  const c = await ctx.db.defectComment.findFirst({ where: { id: commentId, defectId: d.id, deletedAt: null } });
  if (!c) throw new NotFoundError("Comment");
  if (c.authorId !== ctx.actor.userId && !can({ orgRole: ctx.actor.orgRole, projectRole }, "defect:triage")) {
    throw new ForbiddenError("You can only delete your own comments.");
  }
  await ctx.db.defectComment.update({ where: { id: c.id }, data: { deletedAt: new Date() } });
}

/**
 * Record attachment metadata and return the storage key the client uploads to.
 * The presigned upload URL is issued by the storage module (Phase 2, R2/S3).
 */
export async function addAttachment(ctx: ServiceContext, input: AddAttachmentInput) {
  const { project } = await requireProject(ctx, input.projectKey, "attachment:upload");
  const d = await findDefect(ctx, project.id, input.key);
  const safeName = input.fileName.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-120);
  const storageKey = `org/${ctx.actor.organizationId}/defects/${d.id}/${randomUUID()}-${safeName}`;
  const a = await ctx.db.defectAttachment.create({
    data: {
      organizationId: ctx.actor.organizationId,
      defectId: d.id,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      checksum: input.checksum,
      storageKey,
      uploadedById: ctx.actor.userId,
    },
  });
  await logActivity(ctx.db, ctx, {
    action: "defect.attachment_added",
    entityType: "Defect",
    entityId: d.id,
    entityKey: d.key,
    projectId: project.id,
    summary: input.fileName,
  });
  return { id: a.id, storageKey: a.storageKey };
}

export async function deleteAttachment(ctx: ServiceContext, projectKey: string, key: string, attachmentId: string) {
  const { project, projectRole } = await requireProject(ctx, projectKey, "defect:view");
  const d = await findDefect(ctx, project.id, key);
  const a = await ctx.db.defectAttachment.findFirst({ where: { id: attachmentId, defectId: d.id } });
  if (!a) throw new NotFoundError("Attachment");
  if (a.uploadedById !== ctx.actor.userId && !can({ orgRole: ctx.actor.orgRole, projectRole }, "defect:triage")) {
    throw new ForbiddenError("You can only delete files you uploaded.");
  }
  await ctx.db.defectAttachment.delete({ where: { id: a.id } });
}

/** Open defects assigned to the current user, across projects. */
export async function myOpenDefects(ctx: ServiceContext, limit = 50) {
  const rows = await ctx.db.defect.findMany({
    where: { assigneeId: ctx.actor.userId, status: { in: OPEN_STATUSES }, deletedAt: null, project: { deletedAt: null } },
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
    take: limit,
    select: { key: true, title: true, priority: true, severity: true, status: true, project: { select: { key: true } } },
  });
  return rows.map(({ project, ...d }) => ({ ...d, projectKey: project.key }));
}
