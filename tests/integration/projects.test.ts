import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addToProject, createTestOrg, hasDb, type TestOrg } from "./fixtures";

describe.skipIf(!hasDb)("projects + organization services", () => {
  let orgA: TestOrg;
  let orgB: TestOrg;
  let projects: typeof import("@/modules/projects/service");
  let organization: typeof import("@/modules/organization/service");

  beforeAll(async () => {
    projects = await import("@/modules/projects/service");
    organization = await import("@/modules/organization/service");
    orgA = await createTestOrg("Org A");
    orgB = await createTestOrg("Org B");
  });
  afterAll(async () => {
    await orgA?.cleanup();
    await orgB?.cleanup();
  });

  it("lets an admin create, read, update and soft-delete a project", async () => {
    const admin = await orgA.ctxFor("ADMIN");
    const created = await projects.createProject(admin, { key: "PAY", name: "Payments" });
    expect(created.key).toBe("PAY");

    const detail = await projects.getProject(admin, "PAY");
    expect(detail.members).toHaveLength(1);
    expect(detail.members[0].role).toBe("QA_LEAD");
    expect(detail.can["project:manage"]).toBe(true);

    await projects.updateProject(admin, { projectKey: "PAY", name: "Payments Platform" });
    const list = await projects.listProjects(admin, {});
    expect(list.items.map((p) => p.name)).toContain("Payments Platform");

    await expect(projects.createProject(admin, { key: "PAY", name: "Dup" })).rejects.toMatchObject({
      code: "CONFLICT",
    });

    await projects.deleteProject(admin, "PAY");
    await expect(projects.getProject(admin, "PAY")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("hides projects from members who are not on them and enforces project roles", async () => {
    const admin = await orgA.ctxFor("ADMIN");
    const member = await orgA.ctxFor("MEMBER");
    await projects.createProject(admin, { key: "MOB", name: "Mobile" });

    await expect(projects.getProject(member, "MOB")).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await projects.listProjects(member)).items).toHaveLength(0);
    await expect(projects.createProject(member, { key: "XX", name: "Nope" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    await addToProject(admin, "MOB", member, "DEVELOPER");
    const p = await projects.getProject(member, "MOB");
    expect(p.myRole).toBe("DEVELOPER");
    expect(p.can["defect:create"]).toBe(true);
    expect(p.can["testcase:edit"]).toBe(false);
    await expect(projects.updateProject(member, { projectKey: "MOB", name: "x" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    await projects.starProject(member, "MOB", true);
    const shell = await organization.getShellContext(member);
    expect(shell.starredProjects.map((s) => s.key)).toEqual(["MOB"]);
    expect(shell.can["org:manage_members"]).toBe(false);
  });

  it("never exposes another organization's projects", async () => {
    const adminA = await orgA.ctxFor("OWNER");
    const adminB = await orgB.ctxFor("OWNER");
    await projects.createProject(adminB, { key: "SEC", name: "Secret" });
    await expect(projects.getProject(adminA, "SEC")).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await projects.listProjects(adminA)).items.map((p) => p.key)).not.toContain("SEC");
    // Same key is allowed in a different organization.
    await projects.createProject(adminA, { key: "SEC", name: "Ours" });
  });

  it("protects the last owner", async () => {
    const owner = await orgB.ctxFor("OWNER");
    const members = await organization.listMembers(owner);
    const owners = members.filter((m) => m.role === "OWNER");
    // orgB has two owners now (from the previous test and this one); demote one, then the other fails.
    await organization.updateMember(owner, { membershipId: owners[0].membershipId, role: "ORG_ADMIN" });
    await expect(
      organization.updateMember(owner, { membershipId: owners[1].membershipId, role: "ORG_ADMIN" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
