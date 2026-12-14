import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TenancyViolationError } from "@/core/errors";
import { TENANT_MODELS, scopeArgs } from "./tenant-scope";

const ORG_A = "org-a";

describe("scopeArgs", () => {
  it("adds organizationId to reads", () => {
    expect(scopeArgs("Project", "findMany", { where: { status: "ACTIVE" } }, ORG_A)).toEqual({
      where: { status: "ACTIVE", organizationId: ORG_A },
    });
  });

  it("adds organizationId when there is no where clause", () => {
    expect(scopeArgs("Project", "count", undefined, ORG_A)).toEqual({
      where: { organizationId: ORG_A },
    });
  });

  it("rejects reads that target another organization", () => {
    expect(() =>
      scopeArgs("Project", "findFirst", { where: { organizationId: "org-b" } }, ORG_A),
    ).toThrow(TenancyViolationError);
  });

  it("stamps organizationId on creates, including createMany", () => {
    expect(scopeArgs("Project", "create", { data: { key: "PAY" } }, ORG_A)).toEqual({
      data: { key: "PAY", organizationId: ORG_A },
    });
    expect(
      scopeArgs("ActivityLog", "createMany", { data: [{ action: "a" }, { action: "b" }] }, ORG_A),
    ).toEqual({
      data: [
        { action: "a", organizationId: ORG_A },
        { action: "b", organizationId: ORG_A },
      ],
    });
  });

  it("rejects creates for another organization", () => {
    expect(() =>
      scopeArgs("Project", "create", { data: { organizationId: "org-b" } }, ORG_A),
    ).toThrow(TenancyViolationError);
  });

  it("scopes updates and deletes", () => {
    expect(scopeArgs("Project", "deleteMany", {}, ORG_A)).toEqual({
      where: { organizationId: ORG_A },
    });
  });

  it("requires an organization", () => {
    expect(() => scopeArgs("Project", "findMany", {}, "")).toThrow(TenancyViolationError);
  });

  it("leaves non-tenant models alone", () => {
    const args = { where: { email: "a@b.c" } };
    expect(scopeArgs("User", "findUnique", args, ORG_A)).toBe(args);
  });
});

describe("TENANT_MODELS", () => {
  it("lists exactly the schema models that have an organizationId column", () => {
    const schema = readFileSync("prisma/schema.prisma", "utf8");
    const modelsWithOrg = [...schema.matchAll(/model (\w+) \{([\s\S]*?)\n\}/g)]
      .filter(([, , body]) => /^\s+organizationId\s/m.test(body))
      .map(([, name]) => name)
      .sort();
    expect([...TENANT_MODELS].sort()).toEqual(modelsWithOrg);
  });
});
