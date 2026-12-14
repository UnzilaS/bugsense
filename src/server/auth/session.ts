import "server-only";
import { cookies, headers } from "next/headers";
import { prisma } from "@/server/db/client";
import { forTenant, type TenantDb } from "@/server/db/tenant";
import { UnauthenticatedError, ForbiddenError } from "@/core/errors";
import type { OrgRole } from "@/core/rbac/permissions";
import { getIdentity, type Identity } from "./identity";

/** Header or cookie a client may send to pick the organization (slug or id). */
export const ORG_SELECTOR = "x-bugsense-org";

export type Actor = {
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  organizationId: string;
  organizationSlug: string;
  orgRole: OrgRole;
};

/** Everything a service needs: who is acting, and a database client scoped to their org. */
export type ServiceContext = {
  actor: Actor;
  db: TenantDb;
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
  const email = cu.primaryEmailAddress?.emailAddress ?? cu.emailAddresses[0]?.emailAddress;
  if (!email) throw new UnauthenticatedError("Your account has no email address.");
  const name = [cu.firstName, cu.lastName].filter(Boolean).join(" ") || email.split("@")[0];
  return prisma.user.upsert({
    where: { email },
    update: { clerkUserId: cu.id, name, avatarUrl: cu.imageUrl },
    create: { clerkUserId: cu.id, email, name, avatarUrl: cu.imageUrl },
  });
}

async function requestedOrg(identity: Identity): Promise<string | null> {
  if (identity.kind === "clerk" && identity.clerkOrgId) {
    const org = await prisma.organization.findUnique({ where: { clerkOrgId: identity.clerkOrgId } });
    return org?.id ?? null;
  }
  const h = await headers();
  const c = await cookies();
  return h.get(ORG_SELECTOR) ?? c.get(ORG_SELECTOR)?.value ?? null;
}

/**
 * Resolve the signed-in user and the organization they act in.
 * Order: Clerk's active organization, then the x-bugsense-org header/cookie (slug or id),
 * then the user's first active membership.
 */
export async function requireActor(): Promise<Actor> {
  const identity = await getIdentity();
  const user = await findUser(identity);
  if (!user) throw new UnauthenticatedError("Your account is not set up yet.");

  const selector = await requestedOrg(identity);
  const memberships = await prisma.organizationMembership.findMany({
    where: { userId: user.id, status: "ACTIVE", organization: { deletedAt: null } },
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });
  if (memberships.length === 0) {
    throw new ForbiddenError("You are not a member of any organization.");
  }
  const membership = selector
    ? memberships.find((m) => m.organizationId === selector || m.organization.slug === selector)
    : memberships[0];
  if (!membership) throw new ForbiddenError("You are not a member of that organization.");

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    organizationId: membership.organizationId,
    organizationSlug: membership.organization.slug,
    orgRole: membership.role,
  };
}

export async function getServiceContext(): Promise<ServiceContext> {
  const actor = await requireActor();
  return { actor, db: forTenant({ userId: actor.userId, organizationId: actor.organizationId }) };
}

/** For tests and background jobs that already know the actor. */
export function contextFor(actor: Actor): ServiceContext {
  return { actor, db: forTenant({ userId: actor.userId, organizationId: actor.organizationId }) };
}
