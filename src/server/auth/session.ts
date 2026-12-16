import "server-only";
import { cookies, headers } from "next/headers";
import { prisma } from "@/server/db/client";
import { forTenant, type TenantDb } from "@/server/db/tenant";
import { UnauthenticatedError, ForbiddenError, AppError } from "@/core/errors";
import type { OrgRole, ProjectRole } from "@/core/rbac/permissions";
import { getIdentity, type Identity } from "./identity";

/** Header or cookie a client may send to pick the organization (slug or id). */
export const ORG_SELECTOR = "x-bugsense-org";

/** Signed in, but not a member of any organization yet: send them to onboarding. */
export class NoWorkspaceError extends AppError {
  constructor() {
    super("You are not a member of any workspace yet.", "FORBIDDEN");
    this.name = "NoWorkspaceError";
  }
}

export type Actor = {
  userId: string;
  clerkUserId: string | null;
  name: string;
  email: string;
  avatarUrl: string | null;
  organizationId: string;
  organizationSlug: string;
  clerkOrgId: string | null;
  orgRole: OrgRole;
  /** Workspace-wide project role; a ProjectMembership row overrides it per project. */
  defaultProjectRole: ProjectRole | null;
  /** Platform operator acting in an organization they do not belong to. */
  isSuperAdmin: boolean;
};

/** Everything a service needs: who is acting, and a database client scoped to their org. */
export type ServiceContext = {
  actor: Actor;
  db: TenantDb;
};

/** The signed-in user without an organization (onboarding, workspace creation). */
export type SignedInUser = {
  id: string;
  clerkUserId: string | null;
  name: string;
  email: string;
  avatarUrl: string | null;
  isSuperAdmin: boolean;
};

async function findUser(identity: Identity) {
  if (identity.kind === "dev") {
    return prisma.user.findUnique({ where: { email: identity.email } });
  }
  const existing = await prisma.user.findUnique({ where: { clerkUserId: identity.clerkUserId } });
  if (existing) return existing;
  // The Clerk webhook normally creates the user. If it has not arrived yet,
  // provision the user just in time from Clerk's API.
  const { clerkClient } = await import("@clerk/nextjs/server");
  const client = await clerkClient();
  const cu = await client.users.getUser(identity.clerkUserId);
  const email = (cu.primaryEmailAddress?.emailAddress ?? cu.emailAddresses[0]?.emailAddress)?.toLowerCase();
  if (!email) throw new UnauthenticatedError("Your account has no email address.");
  const name = [cu.firstName, cu.lastName].filter(Boolean).join(" ") || email.split("@")[0];
  return prisma.user.upsert({
    where: { email },
    update: { clerkUserId: cu.id, name, avatarUrl: cu.imageUrl },
    create: { clerkUserId: cu.id, email, name, avatarUrl: cu.imageUrl },
  });
}

/** The signed-in user. Throws UnauthenticatedError when nobody is signed in. */
export async function requireUser(): Promise<SignedInUser> {
  const identity = await getIdentity();
  const user = await findUser(identity);
  if (!user) throw new UnauthenticatedError("Your account is not set up yet.");
  return {
    id: user.id,
    clerkUserId: user.clerkUserId,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    isSuperAdmin: user.isSuperAdmin,
  };
}

/**
 * The organization the caller asked for. A header is an explicit request (API clients):
 * if the caller isn't a member it is refused. The cookie only remembers the last
 * workspace picked in the switcher, so a stale one falls back to another workspace.
 */
async function explicitSelector(): Promise<{ value: string; strict: boolean } | null> {
  const h = await headers();
  const header = h.get(ORG_SELECTOR);
  if (header) return { value: header, strict: true };
  const c = await cookies();
  const cookie = c.get(ORG_SELECTOR)?.value;
  return cookie ? { value: cookie, strict: false } : null;
}

function activeMemberships(userId: string) {
  return prisma.organizationMembership.findMany({
    where: { userId, status: "ACTIVE", organization: { deletedAt: null } },
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });
}

/**
 * Resolve the signed-in user and the organization they act in.
 * Order: the x-bugsense-org header or cookie (slug or id, set by the workspace switcher),
 * then Clerk's active organization, then the user's first active membership.
 * A Super Admin may select any organization; they act as an Admin there and every
 * such access is written to that organization's audit log.
 */
export async function requireActor(): Promise<Actor> {
  const identity = await getIdentity();
  const user = await findUser(identity);
  if (!user) throw new UnauthenticatedError("Your account is not set up yet.");

  let memberships = await activeMemberships(user.id);
  const clerkOrgId = identity.kind === "clerk" ? identity.clerkOrgId : null;
  // Just accepted an invite or created an org in Clerk, and the webhook has not
  // arrived: pull the memberships from Clerk once.
  const missingActive = clerkOrgId && !memberships.some((m) => m.organization.clerkOrgId === clerkOrgId);
  if (identity.kind === "clerk" && (memberships.length === 0 || missingActive)) {
    const { syncMembershipsFromClerk } = await import("./clerk-sync");
    if (await syncMembershipsFromClerk(identity.clerkUserId)) memberships = await activeMemberships(user.id);
  }

  const selector = await explicitSelector();
  const bySelector = selector
    ? memberships.find((m) => m.organizationId === selector.value || m.organization.slug === selector.value)
    : undefined;
  const byClerk = clerkOrgId ? memberships.find((m) => m.organization.clerkOrgId === clerkOrgId) : undefined;
  const refused = !!selector?.strict && !bySelector;
  const membership = refused ? undefined : (bySelector ?? byClerk ?? memberships[0]);

  const base = {
    userId: user.id,
    clerkUserId: user.clerkUserId,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
  };

  if (selector && !bySelector && user.isSuperAdmin) {
    const org = await prisma.organization.findFirst({
      where: { OR: [{ id: selector.value }, { slug: selector.value }], deletedAt: null },
    });
    if (org) {
      await auditSuperAdminAccess(user.id, org.id);
      return {
        ...base,
        organizationId: org.id,
        organizationSlug: org.slug,
        clerkOrgId: org.clerkOrgId,
        orgRole: "ADMIN",
        defaultProjectRole: null,
        isSuperAdmin: true,
      };
    }
  }

  if (!membership) {
    if (memberships.length === 0) throw new NoWorkspaceError();
    throw new ForbiddenError("You are not a member of that organization.");
  }

  return {
    ...base,
    organizationId: membership.organizationId,
    organizationSlug: membership.organization.slug,
    clerkOrgId: membership.organization.clerkOrgId,
    orgRole: membership.role,
    defaultProjectRole: membership.defaultProjectRole,
    isSuperAdmin: false,
  };
}

/** One audit entry per Super Admin, organization and hour. */
async function auditSuperAdminAccess(userId: string, organizationId: string) {
  const since = new Date(Date.now() - 60 * 60 * 1000);
  const recent = await prisma.activityLog.findFirst({
    where: { organizationId, actorId: userId, action: "super_admin.accessed", createdAt: { gte: since } },
    select: { id: true },
  });
  if (recent) return;
  await prisma.activityLog.create({
    data: {
      organizationId,
      actorId: userId,
      action: "super_admin.accessed",
      entityType: "Organization",
      entityId: organizationId,
      summary: "A BugSense Super Admin opened this workspace",
      metadata: {},
    },
  });
}

export async function getServiceContext(): Promise<ServiceContext> {
  const actor = await requireActor();
  return { actor, db: forTenant({ userId: actor.userId, organizationId: actor.organizationId }) };
}

/** For tests and background jobs that already know the actor. */
export function contextFor(actor: Actor): ServiceContext {
  return { actor, db: forTenant({ userId: actor.userId, organizationId: actor.organizationId }) };
}
