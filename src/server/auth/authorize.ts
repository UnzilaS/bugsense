import "server-only";
import { can, type Permission, type ProjectRole } from "@/core/rbac/permissions";
import { ForbiddenError, NotFoundError } from "@/core/errors";
import type { Can } from "@/shared/types";
import type { ServiceContext } from "./session";

export type ProjectAccess = {
  project: { id: string; key: string; name: string; organizationId: string };
  projectRole?: ProjectRole;
};

/**
 * True when the actor can see every project in the organization: Owners, Admins,
 * and members with a workspace-wide project role. Everyone else sees only the
 * projects they were added to.
 */
export function seesAllProjects(ctx: ServiceContext) {
  return ctx.actor.orgRole === "OWNER" || ctx.actor.orgRole === "ADMIN" || !!ctx.actor.defaultProjectRole;
}

/** Org-level check. */
export function authorize(ctx: ServiceContext, permission: Permission, projectRole?: ProjectRole) {
  if (!can({ orgRole: ctx.actor.orgRole, projectRole }, permission)) throw new ForbiddenError();
}

/**
 * Load a project by key and check the actor may use it with `permission`.
 * Projects the actor cannot see are reported as not found.
 */
export async function requireProject(
  ctx: ServiceContext,
  projectKey: string,
  permission: Permission = "project:view",
): Promise<ProjectAccess> {
  const project = await ctx.db.project.findFirst({
    where: { key: projectKey.toUpperCase(), deletedAt: null },
    select: { id: true, key: true, name: true, organizationId: true },
  });
  if (!project) throw new NotFoundError("Project");
  const membership = await ctx.db.projectMembership.findFirst({
    where: { projectId: project.id, userId: ctx.actor.userId },
    select: { role: true },
  });
  // A per-project role wins; otherwise the workspace-wide role applies.
  const projectRole = membership?.role ?? ctx.actor.defaultProjectRole ?? undefined;
  const isOrgAdmin = ctx.actor.orgRole === "OWNER" || ctx.actor.orgRole === "ADMIN";
  if (!isOrgAdmin && !projectRole) throw new NotFoundError("Project");
  authorize(ctx, permission, projectRole);
  return { project, projectRole };
}

/** Same as requireProject but by id (for records found by id). */
export async function requireProjectById(
  ctx: ServiceContext,
  projectId: string,
  permission: Permission = "project:view",
): Promise<ProjectAccess> {
  const project = await ctx.db.project.findFirst({
    where: { id: projectId, deletedAt: null },
    select: { key: true },
  });
  if (!project) throw new NotFoundError("Project");
  return requireProject(ctx, project.key, permission);
}

/** Build a `can` map for the permissions a page uses. */
export function canMap(
  ctx: ServiceContext,
  permissions: readonly Permission[],
  projectRole?: ProjectRole,
): Can {
  const out: Can = {};
  for (const p of permissions) out[p] = can({ orgRole: ctx.actor.orgRole, projectRole }, p);
  return out;
}
