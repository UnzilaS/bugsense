import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

/**
 * Route protection.
 * - Pages: signed-out visitors are sent to /sign-in (and back afterwards).
 * - Auth pages: signed-in visitors are sent to the dashboard.
 * - API routes and the Clerk webhook are not redirected: each handler answers
 *   401/403 itself, and every service checks roles against our database.
 * Without Clerk keys (local development with AUTH_DEV_USER_EMAIL) it does nothing.
 */
const clerkConfigured = Boolean(process.env.CLERK_SECRET_KEY && process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

const isAuthPage = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)", "/forgot-password(.*)"]);
const isPublic = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/forgot-password(.*)",
  "/accept-invitation(.*)",
  "/sso-callback(.*)",
  "/api/(.*)",
]);

const clerk = clerkConfigured
  ? clerkMiddleware(async (auth, req) => {
      const { userId } = await auth();
      if (userId && isAuthPage(req)) {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
      if (!userId && !isPublic(req)) {
        const url = new URL("/sign-in", req.url);
        const back = req.nextUrl.pathname + req.nextUrl.search;
        if (back !== "/" && back !== "/dashboard") url.searchParams.set("redirect_url", back);
        return NextResponse.redirect(url);
      }
    })
  : null;

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  return clerk ? clerk(req, event) : NextResponse.next();
}

export const config = {
  matcher: [
    // Skip Next.js internals and static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
