import { expect, type Page } from "@playwright/test";
import { setupClerkTestingToken } from "@clerk/testing/playwright";
import { TEST_CODE, type TestUser } from "./clerk";

/** Open a page with the Clerk testing token attached, so bot protection doesn't block the browser. */
export async function open(page: Page, path: string) {
  await setupClerkTestingToken({ page });
  await page.goto(path);
}

/** Sign in through our own sign-in screen. A new browser is a new device, so Clerk may ask for an email code. */
export async function signInWithPassword(page: Page, user: Pick<TestUser, "email" | "password">, path = "/sign-in") {
  await open(page, path);
  await page.getByLabel("Work email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await passEmailCodeIfAsked(page)
}

export async function passEmailCodeIfAsked(page: Page) {
  const code = page.getByLabel("Verification code");
  const outcome = await Promise.race([
    code.waitFor({ state: "visible", timeout: 20_000 }).then(() => "code" as const),
    page.waitForURL((u) => !/\/sign-in/.test(u.pathname), { timeout: 20_000 }).then(() => "left" as const),
  ]).catch(() => "timeout" as const);
  if (outcome === "code") {
    await code.fill(TEST_CODE);
    await page.getByRole("button", { name: "Verify and sign in" }).click();
  }
  await page.waitForURL((u) => !/\/sign-in/.test(u.pathname), { timeout: 30_000 });
}

/** Call our REST API from inside the page, so Clerk's session cookie (refreshed by Clerk's JS) is used. */
export async function api(page: Page, method: string, path: string, opts: { body?: unknown; org?: string } = {}) {
  return page.evaluate(
    async ({ method, path, body, org }) => {
      const headers: Record<string, string> = { accept: "application/json" };
      if (body !== undefined) headers["content-type"] = "application/json";
      if (org) headers["x-bugsense-org"] = org;
      const res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
      let json: unknown = null;
      try {
        json = await res.json();
      } catch {
        json = null;
      }
      return { status: res.status, json: json as { data?: unknown; error?: { code: string; message: string } } | null };
    },
    { method, path, body: opts.body, org: opts.org },
  );
}

/** Walk the onboarding flow: name the workspace, then either finish every step or skip the optional ones. */
export async function createWorkspaceViaOnboarding(
  page: Page,
  name: string,
  opts: { project?: { name: string; key: string }; invites?: { email: string; role: string }[] } = {},
) {
  await expect(page).toHaveURL(/\/onboarding/);
  const getStarted = page.getByRole("button", { name: "Get started" });
  const nameField = page.getByLabel("Workspace name");
  await expect(getStarted.or(nameField)).toBeVisible({ timeout: 30_000 });
  if (await getStarted.isVisible()) await getStarted.click();
  await nameField.fill(name);
  await page.getByRole("button", { name: "Create workspace" }).click();

  await expect(page.getByRole("heading", { name: `Tell us about ${name}` })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Create your first project" })).toBeVisible();
  if (opts.project) {
    await page.getByLabel("Project name").fill(opts.project.name);
    await page.getByLabel("Key").fill(opts.project.key);
    await page.getByRole("button", { name: "Create project" }).click();
  } else {
    await page.getByRole("button", { name: "Skip for now" }).click();
  }

  await expect(page.getByRole("heading", { name: "Invite your team" })).toBeVisible();
  if (opts.invites?.length) {
    for (const [i, inv] of opts.invites.entries()) {
      await page.getByLabel(`Email ${i + 1}`, { exact: true }).fill(inv.email);
      await page.getByLabel(`Role ${i + 1}`, { exact: true }).click();
      await page.getByRole("option", { name: inv.role, exact: true }).click();
    }
    await page.getByRole("button", { name: "Send invites" }).click();
  } else {
    await page.getByRole("button", { name: "Skip for now" }).click();
  }

  await expect(page.getByRole("heading", { name: "How does your team test?" })).toBeVisible();
  await page.getByRole("button", { name: "Save preferences" }).click();

  await expect(page.getByRole("heading", { name: "Your workspace is ready" })).toBeVisible();
  await page.getByRole("button", { name: "Enter dashboard" }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 45_000 });
}
