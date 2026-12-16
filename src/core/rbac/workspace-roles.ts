import type { OrgRole, ProjectRole } from "./permissions";

/**
 * The roles people see when they invite or manage members. Each one is stored as
 * an organization role plus an optional workspace-wide project role
 * (OrganizationMembership.role + defaultProjectRole). A per-project membership
 * still overrides the workspace-wide role for that project.
 *
 * Super Admin is not here on purpose: it is a platform flag (User.isSuperAdmin)
 * for BugSense operators and can never be granted from inside a workspace.
 */
export const WORKSPACE_ROLES = ["ORG_ADMIN", "QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT", "VIEWER", "MEMBER"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const workspaceRoleMeta: Record<WorkspaceRole | "OWNER", { label: string; description: string }> = {
  OWNER: { label: "Owner", description: "Full control, including billing and deleting the workspace." },
  ORG_ADMIN: { label: "Organization Admin", description: "Manages members, settings, integrations and every project." },
  QA_LEAD: { label: "QA Lead", description: "Owns test strategy: plans, triage, regression and AI review in every project." },
  QA_ENGINEER: { label: "QA Engineer", description: "Writes and runs test cases, reports defects, uses AI generation." },
  DEVELOPER: { label: "Developer", description: "Sees test results, reports and fixes defects assigned to them." },
  PRODUCT: { label: "Product Manager", description: "Manages requirements and reports; reads test results." },
  VIEWER: { label: "Viewer", description: "Read-only access to every project." },
  MEMBER: { label: "Member (project access only)", description: "Sees only the projects they are added to, with the role set there." },
};

export function toMembershipRoles(role: WorkspaceRole): { role: OrgRole; defaultProjectRole: ProjectRole | null } {
  switch (role) {
    case "ORG_ADMIN":
      return { role: "ADMIN", defaultProjectRole: null };
    case "VIEWER":
      return { role: "VIEWER", defaultProjectRole: "VIEWER" };
    case "MEMBER":
      return { role: "MEMBER", defaultProjectRole: null };
    default:
      return { role: "MEMBER", defaultProjectRole: role };
  }
}

export function fromMembershipRoles(role: OrgRole, defaultProjectRole: ProjectRole | null | undefined): WorkspaceRole | "OWNER" {
  if (role === "OWNER") return "OWNER";
  if (role === "ADMIN") return "ORG_ADMIN";
  if (role === "VIEWER") return "VIEWER";
  if (!defaultProjectRole) return "MEMBER";
  return defaultProjectRole === "VIEWER" ? "VIEWER" : defaultProjectRole;
}

export function workspaceRoleLabel(role: OrgRole, defaultProjectRole: ProjectRole | null | undefined) {
  return workspaceRoleMeta[fromMembershipRoles(role, defaultProjectRole)].label;
}
