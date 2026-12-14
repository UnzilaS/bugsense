import "server-only";
import { env, isClerkConfigured } from "@/env";
import { UnauthenticatedError } from "@/core/errors";

/** Who is calling, before we know which organization they act in. */
export type Identity =
  | { kind: "clerk"; clerkUserId: string; clerkOrgId: string | null }
  | { kind: "dev"; email: string };

/**
 * Resolves the caller from Clerk, or in development without Clerk keys from
 * AUTH_DEV_USER_EMAIL. Throws UnauthenticatedError when nobody is signed in.
 */
export async function getIdentity(): Promise<Identity> {
  if (isClerkConfigured()) {
    const { auth } = await import("@clerk/nextjs/server");
    const session = await auth();
    if (!session.userId) throw new UnauthenticatedError();
    return { kind: "clerk", clerkUserId: session.userId, clerkOrgId: session.orgId ?? null };
  }
  const devEmail = env().AUTH_DEV_USER_EMAIL;
  if (devEmail && env().NODE_ENV !== "production") return { kind: "dev", email: devEmail };
  throw new UnauthenticatedError();
}
