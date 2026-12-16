import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { ServiceContext } from "@/server/auth/session";
import { requireProject, seesAllProjects } from "@/server/auth/authorize";
import { can } from "@/core/rbac/permissions";
import { filterList, pageWindow, toPage } from "@/server/db/pagination";
import { userRefs } from "@/server/users";
import type { ListParams } from "@/shared/types";

/**
 * Activity feed. Owners and Admins see the whole organization (the audit log);
 * everyone else sees activity in projects they belong to.
 * Filters: project (key), entityType, actor (user id), action.
 */
export async function listActivity(ctx: ServiceContext, params: ListParams = {}) {
  const f = params.filters ?? {};
  const where: Prisma.ActivityLogWhereInput = {};
  const projectKey = filterList(f.project)?.[0];
  if (projectKey) {
    where.projectId = (await requireProject(ctx, projectKey)).project.id;
  } else if (!can({ orgRole: ctx.actor.orgRole }, "org:view_audit_log")) {
    const mine = seesAllProjects(ctx)
      ? await ctx.db.project.findMany({ where: { deletedAt: null }, select: { id: true } })
      : (await ctx.db.projectMembership.findMany({ where: { userId: ctx.actor.userId }, select: { projectId: true } })).map((m) => ({ id: m.projectId }));
    where.projectId = { in: mine.map((m) => m.id) };
  }
  const types = filterList(f.entityType);
  if (types) where.entityType = { in: types };
  const actors = filterList(f.actor);
  if (actors) where.actorId = { in: actors };
  const actions = filterList(f.action);
  if (actions) where.action = { in: actions };
  if (params.q) where.summary = { contains: params.q, mode: "insensitive" };
  const { skip, take } = pageWindow(params);
  const [rows, total] = await Promise.all([
    ctx.db.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: { project: { select: { key: true, name: true } } },
    }),
    ctx.db.activityLog.count({ where }),
  ]);
  const refs = await userRefs(rows.map((r) => r.actorId));
  const items = rows.map((a) => ({
    id: a.id,
    action: a.action,
    actorType: a.actorType,
    actor: a.actorId ? refs.get(a.actorId) ?? null : null,
    entityType: a.entityType,
    entityId: a.entityId,
    entityKey: a.entityKey,
    summary: a.summary,
    metadata: a.metadata,
    project: a.project,
    createdAt: a.createdAt,
  }));
  return toPage(items, total, skip, take);
}
