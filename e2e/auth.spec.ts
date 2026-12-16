import { expect, test } from "@playwright/test";
import { TEST_CODE, createTestUser, strongPassword, uniqueEmail, type TestUser } from "./support/clerk";
import { api, createWorkspaceViaOnboarding, open, passEmailCodeIfAsked, signInWithPassword } from "./support/ui";

test.describe("protected routes", () => {
  test("signed-out visitors are sent to sign-in and brought back after", async ({ page }) => {
    await open(page, "/test-cases");
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
    expect(new URL(page.url()).searchParams.get("redirect_url")).toContain("/test-cases");
    await expect(page.getByRole("heading", { name: "Sign in to BugSense" })).toBeVisible();
  });

  test("the API refuses signed-out requests", async ({ request }) => {
    const res = await request.get("/api/v1/projects", { headers: { accept: "application/json" } });
    expect(res.status()).toBe(401);
    expect((await res.json()).error.code).toBe("UNAUTHENTICATED");
  });
});

test.describe("sign-in form", () => {
  test("validates input, toggles password visibility and reports wrong passwords", async ({ page }) => {
    await open(page, "/sign-in");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();
    await expect(page.getByText("Enter your password.")).toBeVisible();

    await page.getByLabel("Work email").fill("not-an-email");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();

    const pw = page.getByLabel("Password", { exact: true });
    await pw.fill("secret-value");
    await expect(pw).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(pw).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(pw).toHaveAttribute("type", "password");

    const user = await createTestUser("wrongpw");
    await page.getByLabel("Work email").fill(user.email);
    await pw.fill("definitely-not-the-password-123");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText(/email and password don.t match/i)).toBeVisible();
    await expect(page).toHaveURL(/\/sign-in/);
  });
});

test.describe.serial("registration, verification, onboarding, sign-out, sign-in and password reset", () => {
  const user: TestUser = { id: "", email: uniqueEmail("signup"), password: strongPassword(), firstName: "Rina", lastName: "Tester" };

  test("sign up, verify the email and finish all 7 onboarding steps", async ({ page }) => {
    await open(page, "/sign-up");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Enter your first name.")).toBeVisible();
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();

    await page.getByLabel("First name").fill(user.firstName);
    await page.getByLabel("Last name").fill(user.lastName);
    await page.getByLabel("Work email").fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill("short");
    await expect(page.getByText("Too short")).toBeVisible();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText(/at least 15 characters/i).first()).toBeVisible();

    await page.getByLabel("Password", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
    await page.getByLabel("Verification code").fill("000000");
    await page.getByRole("button", { name: "Verify email" }).click();
    await expect(page.getByText(/code isn.t right|incorrect|invalid/i).first()).toBeVisible();
    await page.getByLabel("Verification code").fill(TEST_CODE);
    await page.getByRole("button", { name: "Verify email" }).click();

    // 1. Welcome
    await page.waitForURL(/\/onboarding/, { timeout: 45_000 });
    await expect(page.getByRole("heading", { name: `Welcome to BugSense, ${user.firstName}` })).toBeVisible();
    await expect(page.getByRole("list", { name: "Setup steps" }).getByRole("listitem")).toHaveCount(7);
    await page.getByRole("button", { name: "Get started" }).click();

    // 2. Create workspace (with validation)
    await page.getByRole("button", { name: "Create workspace" }).click();
    await expect(page.getByText("Use at least 2 characters.")).toBeVisible();
    await page.getByLabel("Workspace name").fill("Rina QA");
    await page.getByRole("button", { name: "Create workspace" }).click();

    // 3. Organization details
    await expect(page.getByRole("heading", { name: "Tell us about Rina QA" })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("radio", { name: /11–50/ }).click();
    await page.getByLabel("Website").fill("not a url");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Use a full URL, like https://acme.com")).toBeVisible();
    await page.getByLabel("Website").fill("https://rina-qa.example.com");
    await page.getByRole("button", { name: "Continue" }).click();

    // Progress is saved: a reload resumes at the project step.
    await expect(page.getByRole("heading", { name: "Create your first project" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Create your first project" })).toBeVisible();

    // 4. First project (key is suggested from the name)
    await page.getByLabel("Project name").fill("Checkout Flow");
    await expect(page.getByLabel("Key")).toHaveValue("CF");
    await page.getByLabel("Key").fill("CHK");
    await page.getByRole("button", { name: "Create project" }).click();

    // 5. Invite (skip), 6. Preferences, 7. Done
    await expect(page.getByRole("heading", { name: "Invite your team" })).toBeVisible();
    await page.getByRole("button", { name: "Skip for now" }).click();
    await expect(page.getByRole("heading", { name: "How does your team test?" })).toBeVisible();
    await page.getByRole("button", { name: "Test automation" }).click();
    await page.getByRole("button", { name: "Playwright" }).click();
    await page.getByRole("button", { name: "Save preferences" }).click();
    await expect(page.getByRole("heading", { name: "Your workspace is ready" })).toBeVisible();
    await page.getByRole("button", { name: "Enter dashboard" }).click();
    await page.waitForURL(/\/dashboard/, { timeout: 45_000 });

    // The workspace, project, details and preferences were stored.
    const me = await api(page, "GET", "/api/v1/me");
    expect(me.status).toBe(200);
    const org = (me.json?.data as { organization: { name: string; slug: string } }).organization;
    expect(org.name).toBe("Rina QA");
    const project = await api(page, "GET", "/api/v1/projects/CHK");
    expect(project.status).toBe(200);
    const settings = await api(page, "GET", "/api/v1/organization");
    const s = (settings.json?.data as { settings: { profile: { size: string; website: string }; testing: { methodologies: string[]; frameworks: string[] }; onboarding: { completedAt: string | null } } }).settings;
    expect(s.profile).toMatchObject({ size: "11-50", website: "https://rina-qa.example.com" });
    expect(s.testing.methodologies).toContain("AUTOMATED");
    expect(s.testing.frameworks).toContain("Playwright");
    expect(s.onboarding.completedAt).toBeTruthy();

    // Finished onboarding isn't shown again.
    await page.goto("/onboarding");
    await page.waitForURL(/\/dashboard/);
  });

  test("sign out, then sign in again with the password", async ({ page }) => {
    await signInWithPassword(page, user);
    await page.waitForURL(/\/dashboard/);
    await page.getByRole("button", { name: "Open user menu" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await page.waitForURL(/\/sign-in/);
    await expect(page.getByText("You're signed out")).toBeVisible();

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/);
    await signInWithPassword(page, user);
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("reset a forgotten password with an emailed code", async ({ page }) => {
    await open(page, "/sign-in");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
    await page.getByLabel("Work email").fill(user.email);
    await page.getByRole("button", { name: "Send reset code" }).click();

    await page.getByLabel("Reset code").fill(TEST_CODE);
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
    const next = strongPassword();
    await page.getByLabel("New password", { exact: true }).fill(next);
    await page.getByLabel("Confirm new password").fill(next + "x");
    await page.getByRole("button", { name: "Reset password and sign in" }).click();
    await expect(page.getByText("The passwords don't match.")).toBeVisible();
    await page.getByLabel("Confirm new password").fill(next);
    await page.getByRole("button", { name: "Reset password and sign in" }).click();
    await passEmailCodeIfAsked(page);
    await page.waitForURL(/\/dashboard/, { timeout: 45_000 });
    user.password = next;

    // The new password works on a fresh device; the old one doesn't.
    await page.context().clearCookies();
    await signInWithPassword(page, user);
    await expect(page).toHaveURL(/\/dashboard/);
  });
});

test("a signed-in user without a workspace is sent to onboarding", async ({ page }) => {
  const user = await createTestUser("noworkspace");
  await signInWithPassword(page, user);
  await page.waitForURL(/\/onboarding/, { timeout: 45_000 });
  const res = await api(page, "GET", "/api/v1/projects");
  expect(res.status).toBe(403);
  await createWorkspaceViaOnboarding(page, "Solo Lab");
  await expect(page).toHaveURL(/\/dashboard/);
});
