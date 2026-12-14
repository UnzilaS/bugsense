import "server-only";
import { prisma } from "@/server/db/client";
import type { ServiceContext } from "@/server/auth/session";
import { authorize, canMap } from "@/server/auth/authorize";
import { logActivity } from "@/server/activity";
import { toUserRef } from "@/server/users";
import { ConflictError, ForbiddenError, NotFoundError } from "@/core/errors";
import type { OrgPermission } from "@/core/rbac/permissions";
import * as repo from "./repository";
import type { InviteMemberInput, UpdateMemberInput, UpdateOrganizationInput } from "./schemas";

const ORG_PERMISSIONS: OrgPermission[] = [
  "org:view",
  "org:manage_settings",
  "org:manage_members",
  "org:manage_billing",
  "org:delete",
  "org:view_audit_log",
  "org:manage_integrations",
  "org:view_ai_usage",
  "project:create",
];

/** Everything the app shell needs: user, current org, org switcher, org-level `can`, starred projects. */
export async function getShellContext(ctx: ServiceContext) {
  const [org, orgs, unread, stars] = await Promise.all([
    repo.getOrganization(ctx.actor.organizationId),
    repo.userOrganizations(ctx.actor.userId),
    ctx.db.notification.count({ where: { userId: ctx.actor.userId, readAt: null } }),
    ctx.db.projectStar.findMany({
      where: { userId: ctx.actor.userId, project: { deletedAt: null } },
      select: { project: { select: { key: true, name: true, color: true } } },
    }),
  ]);
  return {
    user: {
      ...toUserRef({ id: ctx.actor.userId, name: ctx.actor.name, avatarUrl: ctx.actor.avatarUrl }),
      email: ctx.actor.email,
    },
    organization: { id: org.id, name: org.name, slug: org.slug },
    role: ctx.actor.orgRole,
    organizations: orgs.map((m) => ({ ...m.organization, role: m.role })),
    starredProjects: stars.map((s) => s.project),
    unreadNotifications: unread,
    can: canMap(ctx, ORG_PERMISSIONS),
  };
}

export async function getOrganization(ctx: ServiceContext) {
  const org = await repo.getOrganization(ctx.actor.organizationId);
  return { ...org, can: canMap(ctx, ORG_PERMISSIONS) };
}

export async function updateOrganization(ctx: ServiceContext, input: UpdateOrganizationInput) {
  authorize(ctx, "org:manage_settings");
  if (input.slug) {
    const taken = await prisma.organization.findFirst({
      where: { slug: input.slug, id: { not: ctx.actor.organizationId } },
      select: { id: true },
    });
    if (taken) throw new ConflictError("That URL name is already taken.");
  }
  const org = await prisma.organization.update({
    where: { id: ctx.actor.organizationId },
    data: {
      name: input.name,
      slug: input.slug,
      settings: input.settings as object | undefined,
    },
    select: { id: true, name: true, slug: true, settings: true },
  });
  await logActivity(ctx.db, ctx, {
    action: "organization.updated",
    entityType: "Organization",
    entityId: org.id,
    metadata: { fields: Object.keys(input) },
  });
  return org;
}

export async function listMembers(ctx: ServiceContext) {
  authorize(ctx, "org:view");
  const rows = await repo.listMemberships(ctx.db);
  return rows.map((m) => ({
    membershipId: m.id,
    user: { ...toUserRef(m.user), email: m.user.email, title: m.user.title },
    role: m.role,
    status: m.status,
    lastSeenAt: m.user.lastSeenAt,
    joinedAt: m.createdAt,
  }));
}

export async function inviteMember(ctx: ServiceContext, input: InviteMemberInput) {
  authorize(ctx, "org:manage_members");
  if (input.role === "OWNER" && ctx.actor.orgRole !== "OWNER") {
    throw new ForbiddenError("Only an owner can invite another owner.");
  }
  const user = await prisma.user.upsert({
    where: { email: input.email },
    update: {},
    create: { email: input.email, name: input.name ?? input.email.split("@")[0] },
  });
  const existing = await ctx.db.organizationMembership.findFirst({ where: { userId: user.id } });
  if (existing && existing.status !== "DEACTIVATED") {
    throw new ConflictError("This person is already a member or has a pending invite.");
  }
  const membership = existing
    ? await ctx.db.organizationMembership.update({
        where: { id: existing.id },
        data: { role: input.role, status: "INVITED", invitedById: ctx.actor.userId },
      })
    : await ctx.db.organizationMembership.create({
        data: {
          organizationId: ctx.actor.organizationId,
          userId: user.id,
          role: input.role,
          status: "INVITED",
          invitedById: ctx.actor.userId,
        },
      });
  await logActivity(ctx.db, ctx, {
    action: "member.invited",
    entityType: "OrganizationMembership",
    entityId: membership.id,
    summary: `Invited ${input.email} as ${input.role}`,
  });
  return { membershipId: membership.id, email: user.email, role: membership.role, status: membership.status };
}

export async function updateMember(ctx: ServiceContext, input: UpdateMemberInput) {
  authorize(ctx, "org:manage_members");
  const m = await repo.findMembership(ctx.db, input.membershipId);
  if (!m) throw new NotFoundError("Member");
  const touchesOwner = m.role === "OWNER" || input.role === "OWNER";
  if (touchesOwner && ctx.actor.orgRole !== "OWNER") {
    throw new ForbiddenError("Only an owner can change an owner's role.");
  }
  const demotingOwner =
    m.role === "OWNER" && ((input.role && input.role !== "OWNER") || input.status === "DEACTIVATED");
  if (demotingOwner && (await repo.countOwners(ctx.db)) <= 1) {
    throw new ConflictError("An organization needs at least one owner.");
  }
  const updated = await ctx.db.organizationMembership.update({
    where: { id: m.id },
    data: { role: input.role, status: input.status },
  });
  await logActivity(ctx.db, ctx, {
    action: "member.updated",
    entityType: "OrganizationMembership",
    entityId: m.id,
    summary: `Updated ${m.user.name}`,
    metadata: { role: input.role, status: input.status, previousRole: m.role },
  });
  return { membershipId: updated.id, role: updated.role, status: updated.status };
}

export async function removeMember(ctx: ServiceContext, membershipId: string) {
  authorize(ctx, "org:manage_members");
  const m = await repo.findMembership(ctx.db, membershipId);
  if (!m) throw new NotFoundError("Member");
  if (m.role === "OWNER") {
    if (ctx.actor.orgRole !== "OWNER") throw new ForbiddenError("Only an owner can remove an owner.");
    if ((await repo.countOwners(ctx.db)) <= 1) {
      throw new ConflictError("An organization needs at least one owner.");
    }
  }
  await ctx.db.$transaction(async (tx) => {
    await tx.projectMembership.deleteMany({ where: { userId: m.userId } });
    await tx.organizationMembership.delete({ where: { id: m.id } });
  });
  await logActivity(ctx.db, ctx, {
    action: "member.removed",
    entityType: "OrganizationMembership",
    entityId: m.id,
    summary: `Removed ${m.user.name}`,
  });
}
