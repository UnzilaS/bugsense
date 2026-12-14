import "server-only";
import type { ServiceContext } from "@/server/auth/session";
import { authorize, canMap, requireProject } from "@/server/auth/authorize";
import { logActivity } from "@/server/activity";
import { assertOrgMembers, userRefs } from "@/server/users";
import { filterList, orderByFrom, pageWindow, toPage } from "@/server/db/pagination";
import { ConflictError, NotFoundError } from "@/core/errors";
import type { ProjectPermission } from "@/core/rbac/permissions";
import type { ListParams } from "@/shared/types";
import { projectStats, projectWhere, type ProjectStats } from "./repository";
import type { AddProjectMemberInput, CreateProjectInput, UpdateProjectInput } from "./schemas";

const PROJECT_PAGE_PERMISSIONS: ProjectPermission[] = [
  "project:manage",
  "requirement:edit",
  "testcase:edit",
  "plan:manage",
  "execution:execute",
  "defect:create",
  "defect:triage",
  "regression:manage",
  "ai:generate_tests",
  "report:create_share",
];

function health(stats: ProjectStats) {
  const passRate = stats.executed ? (stats.passed / stats.executed) * 100 : null;
  const coverage = stats.requirements ? (stats.coveredRequirements / stats.requirements) * 100 : null;
  const status =
    passRate === null ? "healthy" : passRate < 80 ? "critical" : passRate < 90 ? "at_risk" : "healthy";
  return {
    passRate: passRate === null ? null : Math.round(passRate * 10) / 10,
    coverage: coverage === null ? null : Math.round(coverage),
    health: status as "healthy" | "at_risk" | "critical",
  };
}

export async function listProjects(ctx: ServiceContext, params: ListParams = {}) {
  authorize(ctx, "org:view");
  const seeAll = ctx.actor.orgRole === "OWNER" || ctx.actor.orgRole === "ADMIN";
  const where = projectWhere(ctx.actor.userId, seeAll, params.q, filterList(params.filters?.status));
  const { skip, take } = pageWindow(params);
  const orderBy = orderByFrom(params.sort, ["name", "key", "updatedAt", "createdAt"], [{ name: "asc" }]);
  const [rows, total] = await Promise.all([
    ctx.db.project.findMany({
      where,
      orderBy,
      skip,
      take,
      include: {
        members: { select: { userId: true } },
        stars: { where: { userId: ctx.actor.userId }, select: { userId: true } },
      },
    }),
    ctx.db.project.count({ where }),
  ]);
  const stats = await projectStats(ctx.db, rows.map((r) => r.id));
  const refs = await userRefs(rows.flatMap((r) => [r.leadId, ...r.members.map((m) => m.userId)]));
  const items = rows.map((p) => {
    const s = stats.get(p.id)!;
    return {
      id: p.id,
      key: p.key,
      name: p.name,
      description: p.description,
      color: p.color,
      status: p.status,
      currentRelease: p.currentRelease,
      lead: p.leadId ? refs.get(p.leadId) ?? null : null,
      members: p.members.map((m) => refs.get(m.userId)).filter(Boolean),
      starred: p.stars.length > 0,
      cases: s.cases,
      requirements: s.requirements,
      openDefects: s.openDefects,
      ...health(s),
      updatedAt: p.updatedAt,
    };
  });
  return toPage(items, total, skip, take);
}

export async function getProject(ctx: ServiceContext, projectKey: string) {
  const { project, projectRole } = await requireProject(ctx, projectKey);
  const p = await ctx.db.project.findFirstOrThrow({
    where: { id: project.id },
    include: {
      members: { orderBy: { createdAt: "asc" } },
      stars: { where: { userId: ctx.actor.userId } },
    },
  });
  const stats = (await projectStats(ctx.db, [p.id])).get(p.id)!;
  const refs = await userRefs([p.leadId, ...p.members.map((m) => m.userId)]);
  return {
    id: p.id,
    key: p.key,
    name: p.name,
    description: p.description,
    color: p.color,
    status: p.status,
    currentRelease: p.currentRelease,
    lead: p.leadId ? refs.get(p.leadId) ?? null : null,
    members: p.members.map((m) => ({ user: refs.get(m.userId)!, role: m.role })),
    starred: p.stars.length > 0,
    myRole: projectRole ?? null,
    stats: { ...stats, ...health(stats) },
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    can: canMap(ctx, PROJECT_PAGE_PERMISSIONS, projectRole),
  };
}

export async function createProject(ctx: ServiceContext, input: CreateProjectInput) {
  authorize(ctx, "project:create");
  await assertOrgMembers(ctx.actor.organizationId, [input.leadId]);
  const exists = await ctx.db.project.findFirst({ where: { key: input.key }, select: { id: true } });
  if (exists) throw new ConflictError(`Project key ${input.key} is already used.`);
  const organizationId = ctx.actor.organizationId;
  const project = await ctx.db.$transaction(async (tx) => {
    const p = await tx.project.create({
      data: {
        organizationId,
        key: input.key,
        name: input.name,
        description: input.description,
        color: input.color,
        currentRelease: input.currentRelease,
        leadId: input.leadId ?? ctx.actor.userId,
        createdById: ctx.actor.userId,
      },
    });
    // The creator and the lead start as QA leads of the project.
    const leads = [...new Set([ctx.actor.userId, input.leadId].filter((x): x is string => Boolean(x)))];
    await tx.projectMembership.createMany({
      data: leads.map((userId) => ({ organizationId, projectId: p.id, userId, role: "QA_LEAD" as const })),
    });
    return p;
  });
  await logActivity(ctx.db, ctx, {
    action: "project.created",
    entityType: "Project",
    entityId: project.id,
    entityKey: project.key,
    projectId: project.id,
    summary: `Created project ${project.name}`,
  });
  return { id: project.id, key: project.key, name: project.name };
}

export async function updateProject(ctx: ServiceContext, input: UpdateProjectInput) {
  const { project } = await requireProject(ctx, input.projectKey, "project:manage");
  await assertOrgMembers(ctx.actor.organizationId, [input.leadId]);
  const updated = await ctx.db.project.update({
    where: { id: project.id },
    data: {
      name: input.name,
      description: input.description,
      color: input.color,
      currentRelease: input.currentRelease,
      leadId: input.leadId,
      status: input.status,
    },
  });
  await logActivity(ctx.db, ctx, {
    action: "project.updated",
    entityType: "Project",
    entityId: project.id,
    entityKey: project.key,
    projectId: project.id,
    metadata: { fields: Object.keys(input).filter((k) => k !== "projectKey") },
  });
  return { id: updated.id, key: updated.key, name: updated.name, status: updated.status };
}

/** Soft delete. Org owners/admins only. */
export async function deleteProject(ctx: ServiceContext, projectKey: string) {
  authorize(ctx, "org:manage_settings");
  const { project } = await requireProject(ctx, projectKey);
  await ctx.db.project.update({ where: { id: project.id }, data: { deletedAt: new Date(), status: "ARCHIVED" } });
  await logActivity(ctx.db, ctx, {
    action: "project.deleted",
    entityType: "Project",
    entityId: project.id,
    entityKey: project.key,
    projectId: project.id,
    summary: `Deleted project ${project.name}`,
  });
}

export async function setProjectMember(ctx: ServiceContext, input: AddProjectMemberInput) {
  const { project } = await requireProject(ctx, input.projectKey, "project:manage");
  const orgMember = await ctx.db.organizationMembership.findFirst({
    where: { userId: input.userId, status: { in: ["ACTIVE", "INVITED"] } },
  });
  if (!orgMember) throw new NotFoundError("Member");
  if (orgMember.role === "VIEWER" && input.role !== "VIEWER") {
    throw new ConflictError("Organization viewers can only be project viewers.");
  }
  const existing = await ctx.db.projectMembership.findFirst({
    where: { projectId: project.id, userId: input.userId },
  });
  const m = existing
    ? await ctx.db.projectMembership.update({ where: { id: existing.id }, data: { role: input.role } })
    : await ctx.db.projectMembership.create({
        data: {
          organizationId: ctx.actor.organizationId,
          projectId: project.id,
          userId: input.userId,
          role: input.role,
        },
      });
  await logActivity(ctx.db, ctx, {
    action: existing ? "project.member_updated" : "project.member_added",
    entityType: "ProjectMembership",
    entityId: m.id,
    projectId: project.id,
    metadata: { userId: input.userId, role: input.role },
  });
  return { userId: m.userId, role: m.role };
}

export async function removeProjectMember(ctx: ServiceContext, projectKey: string, userId: string) {
  const { project } = await requireProject(ctx, projectKey, "project:manage");
  const res = await ctx.db.projectMembership.deleteMany({ where: { projectId: project.id, userId } });
  if (!res.count) throw new NotFoundError("Member");
  await logActivity(ctx.db, ctx, {
    action: "project.member_removed",
    entityType: "ProjectMembership",
    projectId: project.id,
    metadata: { userId },
  });
}

export async function starProject(ctx: ServiceContext, projectKey: string, starred: boolean) {
  const { project } = await requireProject(ctx, projectKey);
  if (starred) {
    await ctx.db.projectStar.upsert({
      where: { projectId_userId: { projectId: project.id, userId: ctx.actor.userId } },
      update: {},
      create: { organizationId: ctx.actor.organizationId, projectId: project.id, userId: ctx.actor.userId },
    });
  } else {
    await ctx.db.projectStar.deleteMany({ where: { projectId: project.id, userId: ctx.actor.userId } });
  }
  return { projectKey: project.key, starred };
}
