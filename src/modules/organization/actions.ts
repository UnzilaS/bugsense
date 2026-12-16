"use server";

import { cookies } from "next/headers";
import { runAction } from "@/server/http/action";
import { requireUser, getServiceContext, ORG_SELECTOR } from "@/server/auth/session";
import { toActionError } from "@/server/http/errors";
import type { ActionResult } from "@/shared/types";
import * as service from "./service";
import {
  createWorkspaceSchema,
  inviteMemberSchema,
  onboardingProgressSchema,
  removeMemberSchema,
  resendInviteSchema,
  updateMemberSchema,
  updateOrganizationSchema,
} from "./schemas";

async function rememberOrg(slug: string) {
  const c = await cookies();
  c.set(ORG_SELECTOR, slug, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: false });
}

/** Create a workspace; the creator becomes its Owner and it becomes the active workspace. */
export async function createWorkspaceAction(
  input: unknown,
): Promise<ActionResult<{ id: string; name: string; slug: string; clerkOrgId: string | null }>> {
  try {
    const data = createWorkspaceSchema.parse(input);
    const user = await requireUser();
    const org = await service.createWorkspace(user, data);
    await rememberOrg(org.slug);
    return { ok: true, data: org };
  } catch (err) {
    return { ok: false, error: toActionError(err) };
  }
}

/** Make an organization the active one (the switcher also sets Clerk's active org in the browser). */
export async function switchWorkspaceAction(input: unknown): Promise<ActionResult<{ slug: string }>> {
  try {
    const slug = String((input as { slug?: unknown })?.slug ?? "");
    await rememberOrg(slug);
    // Resolve with the new selector to prove the user may act there.
    const ctx = await getServiceContext();
    if (ctx.actor.organizationSlug !== slug) {
      const c = await cookies();
      c.delete(ORG_SELECTOR);
      return { ok: false, error: { code: "FORBIDDEN", message: "You are not a member of that workspace." } };
    }
    return { ok: true, data: { slug } };
  } catch (err) {
    return { ok: false, error: toActionError(err) };
  }
}

export async function updateOrganizationAction(input: unknown) {
  return runAction(updateOrganizationSchema, input, service.updateOrganization);
}

export async function setOnboardingProgressAction(input: unknown) {
  return runAction(onboardingProgressSchema, input, (ctx, d) => service.setOnboardingProgress(ctx, d.step, d.complete));
}

export async function inviteMemberAction(input: unknown) {
  return runAction(inviteMemberSchema, input, service.inviteMember);
}

export async function resendInviteAction(input: unknown) {
  return runAction(resendInviteSchema, input, (ctx, d) => service.resendInvite(ctx, d.membershipId));
}

export async function updateMemberAction(input: unknown) {
  return runAction(updateMemberSchema, input, service.updateMember);
}

export async function removeMemberAction(input: unknown) {
  return runAction(removeMemberSchema, input, (ctx, d) => service.removeMember(ctx, d.membershipId));
}
