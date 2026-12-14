import "server-only";
import { prisma } from "@/server/db/client";
import type { UserRef } from "@/shared/types";

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

export function toUserRef(u: { id: string; name: string; avatarUrl: string | null }): UserRef {
  return { id: u.id, name: u.name, initials: initials(u.name), avatarUrl: u.avatarUrl };
}

/**
 * Load user refs for a set of ids. Users are global records; callers only pass ids that
 * come from rows already scoped to the actor's organization.
 */
export async function userRefs(ids: (string | null | undefined)[]): Promise<Map<string, UserRef>> {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (!unique.length) return new Map();
  const users = await prisma.user.findMany({
    where: { id: { in: unique } },
    select: { id: true, name: true, avatarUrl: true },
  });
  return new Map(users.map((u) => [u.id, toUserRef(u)]));
}

/** Check that every id is an active member of the organization (for assignees, owners ...). */
export async function assertOrgMembers(organizationId: string, ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (!unique.length) return;
  const count = await prisma.organizationMembership.count({
    where: { organizationId, userId: { in: unique }, status: "ACTIVE" },
  });
  if (count !== unique.length) {
    const { ValidationError } = await import("@/core/errors");
    throw new ValidationError("One or more selected people are not members of this organization.");
  }
}
