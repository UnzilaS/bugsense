import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Cross-tenant isolation against a real Postgres. Skipped when DATABASE_URL is unset;
// CI always sets it. Every phase that adds tenant models extends this file.
const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)("forTenant (integration)", () => {
  // Imported in beforeAll, not in the describe body: Vitest still runs a skipped
  // describe body to collect tests, and loading the client needs DATABASE_URL.
  let prisma: (typeof import("@/server/db/client"))["prisma"];
  let forTenant: (typeof import("@/server/db/tenant"))["forTenant"];
  const suffix = Date.now().toString(36);
  let orgA = "";
  let orgB = "";

  beforeAll(async () => {
    ({ prisma } = await import("@/server/db/client"));
    ({ forTenant } = await import("@/server/db/tenant"));
    orgA = (await prisma.organization.create({ data: { name: "A", slug: `a-${suffix}` } })).id;
    orgB = (await prisma.organization.create({ data: { name: "B", slug: `b-${suffix}` } })).id;
    await prisma.project.create({ data: { organizationId: orgB, key: "SEC", name: "Secret" } });
  });

  afterAll(async () => {
    await prisma.organization.deleteMany({ where: { id: { in: [orgA, orgB] } } });
    await prisma.$disconnect();
  });

  it("creates rows in the caller's organization", async () => {
    const db = forTenant({ userId: "u1", organizationId: orgA });
    const p = await db.project.create({ data: { key: "PAY", name: "Payments" } as never });
    expect(p.organizationId).toBe(orgA);
  });

  it("never returns another organization's rows", async () => {
    const db = forTenant({ userId: "u1", organizationId: orgA });
    const projects = await db.project.findMany();
    expect(projects.map((p) => p.key)).toEqual(["PAY"]);
    expect(await db.project.findFirst({ where: { key: "SEC" } })).toBeNull();
  });

  it("cannot update or delete another organization's rows", async () => {
    const db = forTenant({ userId: "u1", organizationId: orgA });
    const res = await db.project.updateMany({ where: { key: "SEC" }, data: { name: "x" } });
    expect(res.count).toBe(0);
    const del = await db.project.deleteMany({ where: { key: "SEC" } });
    expect(del.count).toBe(0);
    expect(await prisma.project.count({ where: { organizationId: orgB } })).toBe(1);
  });

  it("throws when a query names another organization", async () => {
    const db = forTenant({ userId: "u1", organizationId: orgA });
    await expect(db.project.findMany({ where: { organizationId: orgB } })).rejects.toMatchObject({
      name: "TenancyViolationError",
      code: "NOT_FOUND",
    });
  });
});
