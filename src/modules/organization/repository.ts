import "server-only";
import { prisma } from "@/server/db/client";
import type { TenantDb } from "@/server/db/tenant";

export function findMembership(db: TenantDb, membershipId: string) {
  return db.organizationMembership.findFirst({
    where: { id: membershipId },
    include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
  });
}

export function listMemberships(db: TenantDb) {
  return db.organizationMembership.findMany({
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true, title: true, lastSeenAt: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

export function countOwners(db: TenantDb) {
  return db.organizationMembership.count({ where: { role: "OWNER", status: "ACTIVE" } });
}

/** Organizations the user belongs to (for the org switcher). Not tenant-scoped by design. */
export function userOrganizations(userId: string) {
  return prisma.organizationMembership.findMany({
    where: { userId, status: "ACTIVE", organization: { deletedAt: null } },
    select: { role: true, organization: { select: { id: true, name: true, slug: true, clerkOrgId: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export function getOrganization(organizationId: string) {
  return prisma.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { id: true, name: true, slug: true, clerkOrgId: true, settings: true, aiMonthlyTokenBudget: true, createdAt: true },
  });
}
