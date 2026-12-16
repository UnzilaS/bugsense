import { test as teardown } from "@playwright/test";
import { Client } from "pg";
import { E2E_TAG, clerkBackend } from "./support/clerk";

/** Delete every Clerk user and organization the e2e run created, and their rows in our database. */
teardown("remove e2e users and workspaces", async () => {
  const clerk = clerkBackend();
  const users = (await clerk.users.getUserList({ query: E2E_TAG, limit: 200 })).data.filter((u) =>
    u.emailAddresses.some((e) => e.emailAddress.startsWith(`${E2E_TAG}-`)),
  );
  const orgIds = new Set<string>();
  for (const u of users) {
    const memberships = await clerk.users.getOrganizationMembershipList({ userId: u.id, limit: 100 });
    for (const m of memberships.data) if (m.role === "org:admin") orgIds.add(m.organization.id);
  }
  // Only orgs where no non-test person is a member.
  for (const id of orgIds) {
    const members = await clerk.organizations.getOrganizationMembershipList({ organizationId: id, limit: 100 });
    const allTest = members.data.every((m) => m.publicUserData?.identifier?.startsWith(`${E2E_TAG}-`))
    if (allTest) await clerk.organizations.deleteOrganization(id).catch(() => null);
    else orgIds.delete(id);
  }
  for (const u of users) await clerk.users.deleteUser(u.id).catch(() => null);

  const url = process.env.DATABASE_URL;
  if (!url) return;
  // Plain SQL: the generated Prisma client is ESM-only and Playwright loads tests as CommonJS.
  const db = new Client({ connectionString: url });
  await db.connect();
  try {
    const like = `${E2E_TAG}-%`;
    const { rows } = await db.query<{ id: string }>(
      `SELECT o.id FROM "Organization" o
        WHERE o."clerkOrgId" = ANY($1::text[])
           OR (EXISTS (SELECT 1 FROM "OrganizationMembership" m JOIN "User" u ON u.id = m."userId" WHERE m."organizationId" = o.id AND u.email LIKE $2)
               AND NOT EXISTS (SELECT 1 FROM "OrganizationMembership" m JOIN "User" u ON u.id = m."userId" WHERE m."organizationId" = o.id AND u.email NOT LIKE $2))`,
      [[...orgIds], like],
    );
    for (const o of rows) {
      await db.query(`DELETE FROM "Organization" WHERE id = $1`, [o.id]).catch((err) => console.warn("Couldn't delete test org", o.id, String(err).slice(0, 200)));
    }
    await db.query(`DELETE FROM "User" WHERE email LIKE $1`, [like]).catch((err) => console.warn("Couldn't delete test users", String(err).slice(0, 200)));
  } finally {
    await db.end();
  }
});
