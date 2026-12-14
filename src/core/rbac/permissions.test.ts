import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, can } from "./permissions";
import { assertCan } from "./assert";
import { ForbiddenError } from "@/core/errors";

describe("can", () => {
  it("gives org admins every project permission", () => {
    for (const p of ALL_PERMISSIONS.filter((x) => !x.startsWith("org:"))) {
      expect(can({ orgRole: "ADMIN" }, p)).toBe(true);
    }
  });

  it("keeps billing and deletion for owners only", () => {
    expect(can({ orgRole: "ADMIN" }, "org:manage_billing")).toBe(false);
    expect(can({ orgRole: "OWNER" }, "org:manage_billing")).toBe(true);
    expect(can({ orgRole: "ADMIN" }, "org:delete")).toBe(false);
  });

  it("denies members without a project role", () => {
    expect(can({ orgRole: "MEMBER" }, "project:view")).toBe(false);
  });

  it("applies project roles for members", () => {
    const tester = { orgRole: "MEMBER", projectRole: "QA_ENGINEER" } as const;
    expect(can(tester, "ai:generate_tests")).toBe(true);
    expect(can(tester, "plan:manage")).toBe(false);
    const dev = { orgRole: "MEMBER", projectRole: "DEVELOPER" } as const;
    expect(can(dev, "defect:create")).toBe(true);
    expect(can(dev, "testcase:edit")).toBe(false);
  });

  it("caps org viewers at project viewer rights", () => {
    const viewer = { orgRole: "VIEWER", projectRole: "QA_LEAD" } as const;
    expect(can(viewer, "analytics:view")).toBe(true);
    expect(can(viewer, "plan:manage")).toBe(false);
  });

  it("assertCan throws ForbiddenError", () => {
    expect(() => assertCan({ orgRole: "VIEWER" }, "org:manage_members")).toThrow(ForbiddenError);
  });
});
