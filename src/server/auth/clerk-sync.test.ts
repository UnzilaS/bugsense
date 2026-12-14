import { describe, expect, it } from "vitest";

process.env.DATABASE_URL ??= "postgresql://test:test@localhost:5432/test";
const { mapClerkRole, slugify } = await import("./clerk-sync");

describe("clerk sync helpers", () => {
  it("maps Clerk roles with least privilege for unknown ones", () => {
    expect(mapClerkRole("org:admin")).toBe("ADMIN");
    expect(mapClerkRole("org:member")).toBe("MEMBER");
    expect(mapClerkRole("org:owner")).toBe("OWNER");
    expect(mapClerkRole("org:something_new")).toBe("VIEWER");
  });
  it("makes URL-safe slugs", () => {
    expect(slugify("Acme Financial, Inc.")).toBe("acme-financial-inc");
    expect(slugify("!!!")).toBe("org");
  });
});
