import "server-only";
import { prisma } from "@/server/db/client";
import { type ServiceContext, type SignedInUser } from "@/server/auth/session";
import { authorize, canMap } from "@/server/auth/authorize";
import { logActivity } from "@/server/activity";
import { toUserRef } from "@/server/users";
import { slugify } from "@/server/auth/clerk-sync";
import {
  clerkCreateOrganization,
  clerkInvite,
  clerkRemoveMember,
  clerkRevokeInvites,
  clerkSetMemberRole,
  clerkUpdateOrganization,
} from "@/server/auth/clerk-admin";
import { ConflictError, ForbiddenError, NotFoundError } from "@/core/errors";
import type { OrgPermission } from "@/core/rbac/permissions";
import { toMembershipRoles, fromMembershipRoles } from "@/core/rbac/workspace-roles";
import * as repo from "./repository";
import type {
  CreateWorkspaceInput,
  InviteMemberInput,
  OnboardingStep,
  UpdateMemberInput,
  UpdateOrganizationInput,
} from "./schemas";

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

type Settings = Record<string, unknown> & {
  onboarding?: { step: OnboardingStep; completedAt: string | null };
};

function settingsOf(value: unknown): Settings {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Settings) : {};
}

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
  const organizations = orgs.map((m) => ({ ...m.organization, role: m.role }));
  // A Super Admin visiting an organization they don't belong to still sees it in the switcher.
  if (!organizations.some((o) => o.id === org.id)) {
    organizations.push({ id: org.id, name: org.name, slug: org.slug, clerkOrgId: org.clerkOrgId, role: ctx.actor.orgRole });
  }
  return {
    user: {
      ...toUserRef({ id: ctx.actor.userId, name: ctx.actor.name, avatarUrl: ctx.actor.avatarUrl }),
      email: ctx.actor.email,
    },
    organization: { id: org.id, name: org.name, slug: org.slug, clerkOrgId: org.clerkOrgId },
    role: ctx.actor.orgRole,
    defaultProjectRole: ctx.actor.defaultProjectRole,
    isSuperAdmin: ctx.actor.isSuperAdmin,
    onboarding: settingsOf(org.settings).onboarding ?? null,
    organizations,
    starredProjects: stars.map((s) => s.project),
    unreadNotifications: unread,
    can: canMap(ctx, ORG_PERMISSIONS),
  };
}

export async function getOrganization(ctx: ServiceContext) {
  const org = await repo.getOrganization(ctx.actor.organizationId);
  return { ...org, can: canMap(ctx, ORG_PERMISSIONS) };
}

async function uniqueSlug(base: string) {
  const root = slugify(base).slice(0, 36) || "workspace";
  let slug = root;
  for (let i = 2; await prisma.organization.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${root}-${i}`;
  return slug;
}

/**
 * Create a workspace for the signed-in user, who becomes its Owner.
 * With Clerk, the organization is created in Clerk first and mirrored here at once
 * (the webhook that follows is a no-op), so the user can enter it straight away.
 */
export async function createWorkspace(user: SignedInUser, input: CreateWorkspaceInput) {
  const clerkOrg = user.clerkUserId ? await clerkCreateOrganization(input.name, user.clerkUserId) : null;
  const org = await prisma.$transaction(async (tx) => {
    const created = await tx.organization.create({
      data: {
        clerkOrgId: clerkOrg?.id ?? null,
        name: input.name,
        slug: await uniqueSlug(input.name),
        settings: { onboarding: { step: "details", completedAt: null } },
        subscription: { create: { plan: "FREE", status: "ACTIVE", seats: 5, aiCreditsMonthly: 200_000 } },
      },
    });
    await tx.organizationMembership.create({ data: { organizationId: created.id, userId: user.id, role: "OWNER" } });
    await tx.activityLog.create({
      data: {
        organizationId: created.id,
        actorId: user.id,
        action: "organization.created",
        entityType: "Organization",
        entityId: created.id,
        summary: `Created workspace ${created.name}`,
        metadata: {},
      },
    });
    return created;
  });
  return { id: org.id, name: org.name, slug: org.slug, clerkOrgId: org.clerkOrgId };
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
  const current = await repo.getOrganization(ctx.actor.organizationId);
  const settings = { ...settingsOf(current.settings), ...(input.settings ?? {}) };
  if (input.profile) settings.profile = { ...settingsOf(settings.profile), ...input.profile };
  if (input.testing) settings.testing = input.testing;
  if (input.name && input.name !== current.name) await clerkUpdateOrganization(current.clerkOrgId, input.name);
  const org = await prisma.organization.update({
    where: { id: ctx.actor.organizationId },
    data: { name: input.name, slug: input.slug, settings: settings as object },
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

/** Save where the owner is in onboarding, or mark it finished. */
export async function setOnboardingProgress(ctx: ServiceContext, step: OnboardingStep, complete = false) {
  authorize(ctx, "org:manage_settings");
  const current = await repo.getOrganization(ctx.actor.organizationId);
  const settings = settingsOf(current.settings);
  settings.onboarding = { step, completedAt: complete ? new Date().toISOString() : null };
  await prisma.organization.update({ where: { id: ctx.actor.organizationId }, data: { settings: settings as object } });
  return settings.onboarding;
}

export async function listMembers(ctx: ServiceContext) {
  authorize(ctx, "org:view");
  const rows = await repo.listMemberships(ctx.db);
  return rows.map((m) => ({
    membershipId: m.id,
    user: { ...toUserRef(m.user), email: m.user.email, title: m.user.title },
    role: m.role,
    defaultProjectRole: m.defaultProjectRole,
    workspaceRole: fromMembershipRoles(m.role, m.defaultProjectRole),
    status: m.status,
    lastSeenAt: m.user.lastSeenAt,
    joinedAt: m.createdAt,
  }));
}

async function clerkIdsFor(ctx: ServiceContext, userId: string) {
  const [org, user] = await Promise.all([
    prisma.organization.findUnique({ where: { id: ctx.actor.organizationId }, select: { clerkOrgId: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { clerkUserId: true, email: true } }),
  ]);
  return { clerkOrgId: org?.clerkOrgId ?? null, clerkUserId: user?.clerkUserId ?? null, email: user?.email ?? "" };
}

/**
 * Invite someone by email with a workspace role. The membership is stored here as
 * INVITED with its role; Clerk sends the invitation email. When they accept, Clerk
 * reports the membership and it becomes ACTIVE with the role chosen here.
 */
export async function inviteMember(ctx: ServiceContext, input: InviteMemberInput) {
  authorize(ctx, "org:manage_members");
  const roles = toMembershipRoles(input.role);
  const user = await prisma.user.upsert({
    where: { email: input.email },
    update: {},
    create: { email: input.email, name: input.name ?? input.email.split("@")[0]! },
  });
  const existing = await ctx.db.organizationMembership.findFirst({ where: { userId: user.id } });
  if (existing && existing.status !== "DEACTIVATED") {
    throw new ConflictError(
      existing.status === "INVITED" ? `${input.email} already has a pending invite.` : `${input.email} is already a member.`,
    );
  }
  const membership = existing
    ? await ctx.db.organizationMembership.update({
        where: { id: existing.id },
        data: { ...roles, status: "INVITED", invitedById: ctx.actor.userId },
      })
    : await ctx.db.organizationMembership.create({
        data: {
          organizationId: ctx.actor.organizationId,
          userId: user.id,
          ...roles,
          status: "INVITED",
          invitedById: ctx.actor.userId,
        },
      });
  const { clerkOrgId } = await clerkIdsFor(ctx, user.id);
  try {
    await clerkInvite({ clerkOrgId, email: input.email, role: roles.role, inviterClerkUserId: ctx.actor.clerkUserId });
  } catch (err) {
    // Keep the two systems consistent: no email went out, so no pending invite here either.
    if (existing) await ctx.db.organizationMembership.update({ where: { id: existing.id }, data: { status: "DEACTIVATED" } });
    else await ctx.db.organizationMembership.delete({ where: { id: membership.id } });
    throw clerkFailure(err, "send the invitation");
  }
  await logActivity(ctx.db, ctx, {
    action: "member.invited",
    entityType: "OrganizationMembership",
    entityId: membership.id,
    summary: `Invited ${input.email} as ${input.role}`,
  });
  return { membershipId: membership.id, email: user.email, role: input.role, status: membership.status };
}

/** Send a fresh invitation email for a pending invite. */
export async function resendInvite(ctx: ServiceContext, membershipId: string) {
  authorize(ctx, "org:manage_members");
  const m = await repo.findMembership(ctx.db, membershipId);
  if (!m) throw new NotFoundError("Invite");
  if (m.status !== "INVITED") throw new ConflictError("This person has already joined.");
  const { clerkOrgId } = await clerkIdsFor(ctx, m.userId);
  try {
    await clerkRevokeInvites(clerkOrgId, m.user.email, ctx.actor.clerkUserId);
    await clerkInvite({ clerkOrgId, email: m.user.email, role: m.role, inviterClerkUserId: ctx.actor.clerkUserId });
  } catch (err) {
    throw clerkFailure(err, "resend the invitation");
  }
  await logActivity(ctx.db, ctx, {
    action: "member.invite_resent",
    entityType: "OrganizationMembership",
    entityId: m.id,
    summary: `Resent the invite to ${m.user.email}`,
  });
  return { membershipId: m.id };
}

export async function updateMember(ctx: ServiceContext, input: UpdateMemberInput) {
  authorize(ctx, "org:manage_members");
  const m = await repo.findMembership(ctx.db, input.membershipId);
  if (!m) throw new NotFoundError("Member");
  const next = input.role ? toMembershipRoles(input.role) : null;
  if (m.role === "OWNER" && next) {
    if (ctx.actor.orgRole !== "OWNER") throw new ForbiddenError("Only an owner can change an owner's role.");
    if ((await repo.countOwners(ctx.db)) <= 1) throw new ConflictError("A workspace needs at least one owner.");
  }
  if (m.userId === ctx.actor.userId && input.role) throw new ForbiddenError("You can't change your own role.");
  if (m.role === "OWNER" && input.status === "DEACTIVATED") {
    if (ctx.actor.orgRole !== "OWNER") throw new ForbiddenError("Only an owner can deactivate an owner.");
    if ((await repo.countOwners(ctx.db)) <= 1) throw new ConflictError("A workspace needs at least one owner.");
  }
  const updated = await ctx.db.organizationMembership.update({
    where: { id: m.id },
    data: { ...(next ?? {}), status: input.status },
  });
  if (next && next.role !== m.role && m.status === "ACTIVE") {
    const { clerkOrgId, clerkUserId } = await clerkIdsFor(ctx, m.userId);
    // Best effort: Clerk's role only controls Clerk's own screens; ours is authoritative.
    await clerkSetMemberRole(clerkOrgId, clerkUserId, next.role).catch(() => null);
  }
  await logActivity(ctx.db, ctx, {
    action: "member.updated",
    entityType: "OrganizationMembership",
    entityId: m.id,
    summary: `Updated ${m.user.name}`,
    metadata: { role: input.role, status: input.status, previousRole: fromMembershipRoles(m.role, m.defaultProjectRole) },
  });
  return {
    membershipId: updated.id,
    role: fromMembershipRoles(updated.role, updated.defaultProjectRole),
    status: updated.status,
  };
}

/** Remove a member (or revoke a pending invite). Their work and history stay. */
export async function removeMember(ctx: ServiceContext, membershipId: string) {
  authorize(ctx, "org:manage_members");
  const m = await repo.findMembership(ctx.db, membershipId);
  if (!m) throw new NotFoundError("Member");
  if (m.userId === ctx.actor.userId) throw new ForbiddenError("You can't remove yourself.");
  if (m.role === "OWNER") {
    if (ctx.actor.orgRole !== "OWNER") throw new ForbiddenError("Only an owner can remove an owner.");
    if ((await repo.countOwners(ctx.db)) <= 1) throw new ConflictError("A workspace needs at least one owner.");
  }
  const { clerkOrgId, clerkUserId, email } = await clerkIdsFor(ctx, m.userId);
  try {
    // Clerk first: if it fails, nothing changes and the person can't sneak back in on the next sync.
    if (m.status === "INVITED") await clerkRevokeInvites(clerkOrgId, email, ctx.actor.clerkUserId);
    else await clerkRemoveMember(clerkOrgId, clerkUserId);
  } catch (err) {
    throw clerkFailure(err, m.status === "INVITED" ? "revoke the invitation" : "remove the member");
  }
  await ctx.db.$transaction(async (tx) => {
    await tx.projectMembership.deleteMany({ where: { userId: m.userId } });
    await tx.organizationMembership.delete({ where: { id: m.id } });
  });
  await logActivity(ctx.db, ctx, {
    action: m.status === "INVITED" ? "member.invite_revoked" : "member.removed",
    entityType: "OrganizationMembership",
    entityId: m.id,
    summary: m.status === "INVITED" ? `Revoked the invite to ${m.user.email}` : `Removed ${m.user.name}`,
  });
}

function clerkFailure(err: unknown, what: string) {
  const e = err as { errors?: { longMessage?: string; message?: string; code?: string }[] };
  const detail = e.errors?.[0];
  if (detail?.code === "organization_membership_quota_exceeded") {
    return new ConflictError("This workspace has reached its member limit. Remove someone or raise the limit in Clerk.");
  }
  if (detail?.code === "duplicate_record") return new ConflictError("That person already has a pending invitation.");
  console.error(`Clerk could not ${what}`, err);
  return new ConflictError(`We couldn't ${what}. ${detail?.longMessage ?? detail?.message ?? "Please try again."}`);
}
