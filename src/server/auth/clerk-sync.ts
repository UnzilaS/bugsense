import "server-only";
import type { OrgRole } from "@/generated/prisma/enums";
import { prisma } from "@/server/db/client";

/**
 * Mirror Clerk users, organizations and memberships into our tables.
 * Runs outside any tenant (system actor), so it uses the unscoped client on purpose.
 * Every handler is idempotent: Clerk retries deliveries.
 */

type ClerkEmail = { id: string; email_address: string };
export type ClerkUserData = {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  image_url?: string | null;
  primary_email_address_id?: string | null;
  email_addresses?: ClerkEmail[];
};
export type ClerkOrgData = { id: string; name: string; slug?: string | null; created_by?: string | null };
export type ClerkMembershipData = {
  role: string;
  organization: { id: string; name: string; slug?: string | null };
  public_user_data: { user_id: string; first_name?: string | null; last_name?: string | null; identifier?: string; image_url?: string | null };
};

/** Clerk role keys to ours. Unknown roles get the least privilege. */
export function mapClerkRole(role: string): OrgRole {
  switch (role) {
    case "org:owner":
      return "OWNER";
    case "org:admin":
      return "ADMIN";
    case "org:member":
      return "MEMBER";
    default:
      return "VIEWER";
  }
}

export function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "org"
  );
}

async function uniqueSlug(base: string, exceptClerkOrgId?: string) {
  let slug = slugify(base);
  for (let i = 2; ; i++) {
    const hit = await prisma.organization.findUnique({ where: { slug }, select: { clerkOrgId: true } });
    if (!hit || hit.clerkOrgId === exceptClerkOrgId) return slug;
    slug = `${slugify(base)}-${i}`;
  }
}

export async function upsertUser(u: ClerkUserData) {
  const primary = u.email_addresses?.find((e) => e.id === u.primary_email_address_id) ?? u.email_addresses?.[0];
  if (!primary) return null;
  const email = primary.email_address.toLowerCase();
  const name = [u.first_name, u.last_name].filter(Boolean).join(" ") || email.split("@")[0]!;
  // Match by Clerk id first, then by email (an invited user signing up for the first time).
  const existing =
    (await prisma.user.findUnique({ where: { clerkUserId: u.id } })) ??
    (await prisma.user.findUnique({ where: { email } }));
  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: { clerkUserId: u.id, email, name, avatarUrl: u.image_url ?? null },
    });
  }
  return prisma.user.create({ data: { clerkUserId: u.id, email, name, avatarUrl: u.image_url ?? null } });
}

/** A deleted Clerk user loses access everywhere; their records stay for history. */
export async function deactivateUser(clerkUserId: string) {
  const user = await prisma.user.findUnique({ where: { clerkUserId } });
  if (!user) return;
  await prisma.organizationMembership.updateMany({ where: { userId: user.id }, data: { status: "DEACTIVATED" } });
}

export async function upsertOrganization(o: ClerkOrgData) {
  const existing = await prisma.organization.findUnique({ where: { clerkOrgId: o.id } });
  if (existing) {
    return prisma.organization.update({ where: { id: existing.id }, data: { name: o.name } });
  }
  const org = await prisma.organization.create({
    data: {
      clerkOrgId: o.id,
      name: o.name,
      slug: await uniqueSlug(o.slug || o.name),
      subscription: { create: { plan: "FREE", status: "ACTIVE", seats: 5, aiCreditsMonthly: 200_000 } },
    },
  });
  if (o.created_by) {
    const creator = await prisma.user.findUnique({ where: { clerkUserId: o.created_by } });
    if (creator) {
      await prisma.organizationMembership.upsert({
        where: { organizationId_userId: { organizationId: org.id, userId: creator.id } },
        update: { role: "OWNER", status: "ACTIVE" },
        create: { organizationId: org.id, userId: creator.id, role: "OWNER" },
      });
    }
  }
  return org;
}

export async function softDeleteOrganization(clerkOrgId: string) {
  await prisma.organization.updateMany({ where: { clerkOrgId, deletedAt: null }, data: { deletedAt: new Date() } });
}

export async function upsertMembership(m: ClerkMembershipData) {
  const org = await upsertOrganization({ id: m.organization.id, name: m.organization.name, slug: m.organization.slug });
  let user = await prisma.user.findUnique({ where: { clerkUserId: m.public_user_data.user_id } });
  if (!user && m.public_user_data.identifier?.includes("@")) {
    user = await upsertUser({
      id: m.public_user_data.user_id,
      first_name: m.public_user_data.first_name,
      last_name: m.public_user_data.last_name,
      image_url: m.public_user_data.image_url,
      primary_email_address_id: "p",
      email_addresses: [{ id: "p", email_address: m.public_user_data.identifier }],
    });
  }
  if (!user) return null;
  const role = mapClerkRole(m.role);
  const existing = await prisma.organizationMembership.findUnique({
    where: { organizationId_userId: { organizationId: org.id, userId: user.id } },
  });
  // Never demote an owner from a Clerk event that only knows "admin".
  const keepOwner = existing?.role === "OWNER" && role === "ADMIN";
  return prisma.organizationMembership.upsert({
    where: { organizationId_userId: { organizationId: org.id, userId: user.id } },
    update: { role: keepOwner ? "OWNER" : role, status: "ACTIVE" },
    create: { organizationId: org.id, userId: user.id, role },
  });
}

export async function removeMembership(m: ClerkMembershipData) {
  const [org, user] = await Promise.all([
    prisma.organization.findUnique({ where: { clerkOrgId: m.organization.id } }),
    prisma.user.findUnique({ where: { clerkUserId: m.public_user_data.user_id } }),
  ]);
  if (!org || !user) return;
  await prisma.organizationMembership.updateMany({
    where: { organizationId: org.id, userId: user.id },
    data: { status: "DEACTIVATED" },
  });
}
