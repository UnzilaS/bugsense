import "server-only";
import { env, isClerkConfigured } from "@/env";
import type { OrgRole } from "@/core/rbac/permissions";

/**
 * Thin wrapper over Clerk's Backend API for the workspace features.
 * Every function is a no-op (returns null) when Clerk is not configured, so local
 * development with AUTH_DEV_USER_EMAIL keeps working against the database alone.
 */

async function client() {
  if (!isClerkConfigured()) return null;
  const { clerkClient } = await import("@clerk/nextjs/server");
  return clerkClient();
}

/** Our org role to Clerk's. Clerk only has admin and member by default. */
export function toClerkRole(role: OrgRole) {
  return role === "OWNER" || role === "ADMIN" ? "org:admin" : "org:member";
}

export async function clerkCreateOrganization(name: string, createdBy: string) {
  const c = await client();
  if (!c) return null;
  return c.organizations.createOrganization({ name, createdBy });
}

export async function clerkUpdateOrganization(clerkOrgId: string | null, name: string) {
  const c = await client();
  if (!c || !clerkOrgId) return null;
  return c.organizations.updateOrganization(clerkOrgId, { name });
}

export async function clerkInvite(params: {
  clerkOrgId: string | null;
  email: string;
  role: OrgRole;
  inviterClerkUserId: string | null;
}) {
  const c = await client();
  if (!c || !params.clerkOrgId) return null;
  return c.organizations.createOrganizationInvitation({
    organizationId: params.clerkOrgId,
    emailAddress: params.email,
    role: toClerkRole(params.role),
    inviterUserId: params.inviterClerkUserId ?? undefined,
    redirectUrl: `${env().NEXT_PUBLIC_APP_URL}/accept-invitation`,
  });
}

/** Revoke every pending Clerk invitation for this email in the org. */
export async function clerkRevokeInvites(clerkOrgId: string | null, email: string, requestingClerkUserId: string | null) {
  const c = await client();
  if (!c || !clerkOrgId) return;
  const list = await c.organizations.getOrganizationInvitationList({ organizationId: clerkOrgId, status: ["pending"], limit: 100 });
  for (const inv of list.data.filter((i) => i.emailAddress.toLowerCase() === email.toLowerCase())) {
    await c.organizations.revokeOrganizationInvitation({
      organizationId: clerkOrgId,
      invitationId: inv.id,
      requestingUserId: requestingClerkUserId ?? undefined,
    });
  }
}

export async function clerkSetMemberRole(clerkOrgId: string | null, clerkUserId: string | null, role: OrgRole) {
  const c = await client();
  if (!c || !clerkOrgId || !clerkUserId) return null;
  return c.organizations.updateOrganizationMembership({ organizationId: clerkOrgId, userId: clerkUserId, role: toClerkRole(role) });
}

export async function clerkRemoveMember(clerkOrgId: string | null, clerkUserId: string | null) {
  const c = await client();
  if (!c || !clerkOrgId || !clerkUserId) return null;
  try {
    return await c.organizations.deleteOrganizationMembership({ organizationId: clerkOrgId, userId: clerkUserId });
  } catch (err) {
    // Already gone in Clerk: nothing to undo.
    if ((err as { status?: number }).status === 404) return null;
    throw err;
  }
}

/** The user's organization memberships as Clerk sees them. */
export async function clerkMembershipsOf(clerkUserId: string) {
  const c = await client();
  if (!c) return [];
  const res = await c.users.getOrganizationMembershipList({ userId: clerkUserId, limit: 100 });
  return res.data;
}
