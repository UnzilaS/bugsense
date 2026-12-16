import { expect, test, type Browser, type Page } from "@playwright/test";
import { createTestUser, invitationUrl, type TestUser } from "./support/clerk";
import { api, createWorkspaceViaOnboarding, open, signInWithPassword } from "./support/ui";

type Member = { membershipId: string; user: { email: string }; role: string; workspaceRole: string; status: string };

test.describe.serial("workspace management and role-based access", () => {
  let owner: TestUser;
  let member: TestUser;
  let outsider: TestUser;
  let ownerPage: Page;
  let memberPage: Page;
  let org: { slug: string; clerkOrgId: string };

  async function newPage(browser: Browser) {
    const context = await browser.newContext();
    return context.newPage();
  }

  const members = async (page: Page) => {
    const res = await api(page, "GET", "/api/v1/organization/members");
    expect(res.status).toBe(200);
    return res.json!.data as Member[];
  };

  test.beforeAll(async () => {
    [owner, member, outsider] = await Promise.all([
      createTestUser("owner", "Olivia", "Owner"),
      createTestUser("member", "Max", "Member"),
      createTestUser("outsider", "Otto", "Outsider"),
    ]);
  });

  test.afterAll(async () => {
    await ownerPage?.context().close();
    await memberPage?.context().close();
  });

  test("owner creates a workspace and invites a Viewer during onboarding", async ({ browser }) => {
    ownerPage = await newPage(browser);
    await signInWithPassword(ownerPage, owner);
    await createWorkspaceViaOnboarding(ownerPage, "Acme E2E", {
      project: { name: "Payments", key: "PAY" },
      invites: [{ email: member.email, role: "Viewer" }],
    });
    const me = await api(ownerPage, "GET", "/api/v1/me");
    org = (me.json!.data as { organization: { slug: string; clerkOrgId: string } }).organization;
    expect(org.clerkOrgId).toMatch(/^org_/);

    const invited = (await members(ownerPage)).find((m) => m.user.email === member.email);
    expect(invited).toMatchObject({ status: "INVITED", workspaceRole: "VIEWER" });

    // The Team page shows the pending invite.
    await ownerPage.goto("/team");
    const row = ownerPage.getByRole("row", { name: new RegExp(member.email.replace(/[+.]/g, "\\$&")) });
    await expect(row).toBeVisible();
    await expect(row.getByText("Invited")).toBeVisible();
  });

  test("the invited person accepts the invitation and joins as a Viewer", async ({ browser }) => {
    memberPage = await newPage(browser);
    await open(memberPage, await invitationUrl(org.clerkOrgId, member.email));
    await memberPage.waitForURL(/\/accept-invitation|\/dashboard/, { timeout: 45_000 });
    await memberPage.waitForURL(/\/dashboard/, { timeout: 45_000 });

    const me = await api(memberPage, "GET", "/api/v1/me");
    expect(me.status).toBe(200);
    expect((me.json!.data as { organization: { slug: string } }).organization.slug).toBe(org.slug);

    const joined = (await members(ownerPage)).find((m) => m.user.email === member.email);
    expect(joined).toMatchObject({ status: "ACTIVE", workspaceRole: "VIEWER" });
  });

  test("a Viewer can read but not change anything", async () => {
    expect((await api(memberPage, "GET", "/api/v1/projects/PAY")).status).toBe(200);

    const createProject = await api(memberPage, "POST", "/api/v1/projects", { body: { name: "Sneaky", key: "SNK" } });
    expect(createProject.status).toBe(403);
    expect(createProject.json?.error?.code).toBe("FORBIDDEN");

    const createDefect = await api(memberPage, "POST", "/api/v1/projects/PAY/defects", { body: { title: "Viewer should not file this" } });
    expect(createDefect.status).toBe(403);

    const self = (await members(memberPage)).find((m) => m.user.email === member.email)!;
    const promote = await api(memberPage, "PATCH", `/api/v1/organization/members/${self.membershipId}`, { body: { role: "ORG_ADMIN" } });
    expect(promote.status).toBe(403);

    const invite = await api(memberPage, "POST", "/api/v1/organization/members", { body: { email: "someone+clerk_test@example.com", role: "VIEWER" } });
    expect(invite.status).toBe(403);

    // Admin-only pages are not available.
    await memberPage.goto("/team");
    await expect(memberPage.getByRole("button", { name: "Invite members" })).toHaveCount(0);
  });

  test("the owner promotes the Viewer to Developer from the Team page", async () => {
    await ownerPage.goto("/team");
    await ownerPage.getByRole("combobox", { name: `Role for ${member.firstName} ${member.lastName}` }).click();
    await ownerPage.getByRole("option", { name: "Developer", exact: true }).click();
    await expect(ownerPage.getByText("Role changed to Developer")).toBeVisible();

    const updated = (await members(ownerPage)).find((m) => m.user.email === member.email);
    expect(updated?.workspaceRole).toBe("DEVELOPER");

    // A Developer can now report defects in every project, but still can't create projects.
    const createDefect = await api(memberPage, "POST", "/api/v1/projects/PAY/defects", { body: { title: "Checkout total rounds wrong" } });
    expect(createDefect.status).toBe(201);
    const createProject = await api(memberPage, "POST", "/api/v1/projects", { body: { name: "Sneaky", key: "SNK" } });
    expect(createProject.status).toBe(403);
  });

  test("the owner can't change their own role or remove themselves", async () => {
    const self = (await members(ownerPage)).find((m) => m.user.email === owner.email)!;
    const demote = await api(ownerPage, "PATCH", `/api/v1/organization/members/${self.membershipId}`, { body: { role: "VIEWER" } });
    expect([403, 409]).toContain(demote.status);
    const leave = await api(ownerPage, "DELETE", `/api/v1/organization/members/${self.membershipId}`);
    expect([403, 409]).toContain(leave.status);
  });

  test("someone from another workspace can't see or reach this one", async ({ browser }) => {
    const page = await newPage(browser);
    try {
      await signInWithPassword(page, outsider);
      await createWorkspaceViaOnboarding(page, "Other Corp");

      // Projects of another workspace don't exist from here.
      expect((await api(page, "GET", "/api/v1/projects/PAY")).status).toBe(404);
      const list = await api(page, "GET", "/api/v1/projects");
      const data = list.json!.data as { items?: { key: string }[] } | { key: string }[];
      const keys = (Array.isArray(data) ? data : (data.items ?? [])).map((p) => p.key);
      expect(keys).not.toContain("PAY");

      // Asking for the other workspace explicitly is refused.
      const forced = await api(page, "GET", "/api/v1/organization/members", { org: org.slug });
      expect(forced.status).toBe(403);
      const forcedProject = await api(page, "GET", "/api/v1/projects/PAY", { org: org.slug });
      expect(forcedProject.status).toBe(403);
    } finally {
      await page.context().close();
    }
  });

  test("the owner removes the member, who then loses access", async () => {
    await ownerPage.goto("/team");
    await ownerPage.getByRole("button", { name: `Actions for ${member.firstName} ${member.lastName}` }).click();
    await ownerPage.getByRole("menuitem", { name: "Remove from workspace" }).click();
    await ownerPage.getByRole("button", { name: "Remove member" }).click();
    await expect(ownerPage.getByText(`${member.firstName} ${member.lastName} was removed`)).toBeVisible();

    expect((await members(ownerPage)).some((m) => m.user.email === member.email)).toBe(false);

    const after = await api(memberPage, "GET", "/api/v1/projects/PAY", { org: org.slug });
    expect(after.status).toBe(403);
    await memberPage.goto("/dashboard");
    await memberPage.waitForURL(/\/onboarding/, { timeout: 45_000 });
  });
});
