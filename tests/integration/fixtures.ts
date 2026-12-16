import { prisma } from "@/server/db/client";
import { contextFor, type Actor, type ServiceContext } from "@/server/auth/session";
import type { OrgRole, ProjectRole } from "@/core/rbac/permissions";

export const hasDb = !!process.env.DATABASE_URL;

let seq = 0;
const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

export type TestOrg = {
  id: string;
  slug: string;
  ctxFor: (role: OrgRole, opts?: { defaultProjectRole?: ProjectRole }) => Promise<ServiceContext>;
  cleanup: () => Promise<void>;
};

/** Create an isolated organization. `ctxFor` creates a fresh user with that org role. */
export async function createTestOrg(name = "Test Org"): Promise<TestOrg> {
  const slug = `t-${uid()}`;
  const org = await prisma.organization.create({ data: { name, slug } });
  const userIds: string[] = [];
  return {
    id: org.id,
    slug,
    async ctxFor(role, opts) {
      const u = await prisma.user.create({
        data: { email: `${role.toLowerCase()}-${uid()}@test.local`, name: `${role} User` },
      });
      userIds.push(u.id);
      await prisma.organizationMembership.create({
        data: { organizationId: org.id, userId: u.id, role, defaultProjectRole: opts?.defaultProjectRole ?? null },
      });
      const actor: Actor = {
        userId: u.id,
        clerkUserId: null,
        name: u.name,
        email: u.email,
        avatarUrl: null,
        organizationId: org.id,
        organizationSlug: slug,
        clerkOrgId: null,
        orgRole: role,
        defaultProjectRole: opts?.defaultProjectRole ?? null,
        isSuperAdmin: false,
      };
      return contextFor(actor);
    },
    async cleanup() {
      await prisma.organization.delete({ where: { id: org.id } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    },
  };
}

/** Add an existing org user to a project with a project role. */
export async function addToProject(owner: ServiceContext, projectKey: string, user: ServiceContext, role: ProjectRole) {
  const { setProjectMember } = await import("@/modules/projects/service");
  await setProjectMember(owner, { projectKey, userId: user.actor.userId, role });
}
