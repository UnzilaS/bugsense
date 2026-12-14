import { NextResponse } from "next/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import {
  deactivateUser,
  removeMembership,
  softDeleteOrganization,
  upsertMembership,
  upsertOrganization,
  upsertUser,
  type ClerkMembershipData,
  type ClerkOrgData,
  type ClerkUserData,
} from "@/server/auth/clerk-sync";

/**
 * Clerk → BugSense sync. Signed with CLERK_WEBHOOK_SIGNING_SECRET (Svix);
 * unsigned or tampered requests are rejected before anything is read.
 */
export async function POST(req: Request) {
  let evt;
  try {
    evt = await verifyWebhook(req as Parameters<typeof verifyWebhook>[0]);
  } catch {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Invalid signature." } }, { status: 400 });
  }
  const data = evt.data as unknown;
  switch (evt.type) {
    case "user.created":
    case "user.updated":
      await upsertUser(data as ClerkUserData);
      break;
    case "user.deleted":
      if ((data as { id?: string }).id) await deactivateUser((data as { id: string }).id);
      break;
    case "organization.created":
    case "organization.updated":
      await upsertOrganization(data as ClerkOrgData);
      break;
    case "organization.deleted":
      if ((data as { id?: string }).id) await softDeleteOrganization((data as { id: string }).id);
      break;
    case "organizationMembership.created":
    case "organizationMembership.updated":
      await upsertMembership(data as ClerkMembershipData);
      break;
    case "organizationMembership.deleted":
      await removeMembership(data as ClerkMembershipData);
      break;
    default:
      break;
  }
  return NextResponse.json({ received: true });
}
