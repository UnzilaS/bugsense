/**
 * Test users and workspaces live in the Clerk *development* instance and the local database.
 * Every e2e email contains "+clerk_test", so Clerk sends no email and accepts the code 424242.
 * global.teardown.ts deletes everything tagged with E2E_TAG.
 */
import { randomBytes } from "node:crypto";
import { createClerkClient } from "@clerk/backend";

export const E2E_TAG = "bugsense-e2e";
export const TEST_CODE = "424242";

export function clerkBackend() {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) throw new Error("CLERK_SECRET_KEY is not set (expected in .env.local)");
  if (!secretKey.startsWith("sk_test_")) throw new Error("e2e tests only run against a Clerk development instance (sk_test_ key)");
  return createClerkClient({ secretKey });
}

export function uniqueEmail(label: string) {
  return `${E2E_TAG}-${label}-${Date.now().toString(36)}${randomBytes(2).toString("hex")}+clerk_test@example.com`;
}

/** Long and random, so it passes Clerk's 15-character minimum and breached-password check. */
export function strongPassword() {
  return `Bs-${randomBytes(12).toString("base64url")}-9x`;
}

export type TestUser = { id: string; email: string; password: string; firstName: string; lastName: string };

export async function createTestUser(label: string, firstName = "E2E", lastName = label): Promise<TestUser> {
  const email = uniqueEmail(label.toLowerCase());
  const password = strongPassword();
  const user = await clerkBackend().users.createUser({
    emailAddress: [email],
    password,
    firstName,
    lastName,
    publicMetadata: { e2e: E2E_TAG },
  });
  return { id: user.id, email, password, firstName, lastName };
}

/** The accept link Clerk would email for a pending invitation to this address. */
export async function invitationUrl(clerkOrgId: string, email: string) {
  const list = await clerkBackend().organizations.getOrganizationInvitationList({ organizationId: clerkOrgId, status: ["pending"] });
  const inv = list.data.find((i) => i.emailAddress.toLowerCase() === email.toLowerCase());
  if (!inv?.url) throw new Error(`No pending invitation with a URL for ${email}`);
  return inv.url;
}
