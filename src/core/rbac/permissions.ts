/**
 * Single source of truth for permissions. Mirrors docs/USER_ROLES.md.
 * Services call `can()`; the UI uses it only to hide controls.
 */
export const ORG_ROLES = ["OWNER", "ADMIN", "MEMBER", "VIEWER"] as const;
export const PROJECT_ROLES = ["QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT", "VIEWER"] as const;

export type OrgRole = (typeof ORG_ROLES)[number];
export type ProjectRole = (typeof PROJECT_ROLES)[number];

const ORG_PERMISSIONS = {
  "org:view": ["OWNER", "ADMIN", "MEMBER", "VIEWER"],
  "org:manage_settings": ["OWNER", "ADMIN"],
  "org:manage_members": ["OWNER", "ADMIN"],
  "org:manage_billing": ["OWNER"],
  "org:delete": ["OWNER"],
  "org:view_audit_log": ["OWNER", "ADMIN"],
  "org:manage_integrations": ["OWNER", "ADMIN"],
  "org:view_ai_usage": ["OWNER", "ADMIN"],
  "project:create": ["OWNER", "ADMIN"],
} as const satisfies Record<string, readonly OrgRole[]>;

const PROJECT_PERMISSIONS = {
  "project:view": ["QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT", "VIEWER"],
  "project:manage": ["QA_LEAD"],
  "requirement:view": ["QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT", "VIEWER"],
  "requirement:edit": ["QA_LEAD", "QA_ENGINEER", "PRODUCT"],
  "requirement:delete": ["QA_LEAD", "PRODUCT"],
  "requirement:import": ["QA_LEAD", "PRODUCT"],
  "ai:quality_check": ["QA_LEAD", "QA_ENGINEER", "PRODUCT"],
  "ai:generate_tests": ["QA_LEAD", "QA_ENGINEER"],
  "ai:review_drafts": ["QA_LEAD", "QA_ENGINEER"],
  "testcase:view": ["QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT", "VIEWER"],
  "testcase:edit": ["QA_LEAD", "QA_ENGINEER"],
  "testcase:delete": ["QA_LEAD"],
  "testcase:import_export": ["QA_LEAD", "QA_ENGINEER"],
  "plan:view": ["QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT", "VIEWER"],
  "plan:manage": ["QA_LEAD"],
  "execution:execute": ["QA_LEAD", "QA_ENGINEER"],
  "execution:edit_any": ["QA_LEAD"],
  "defect:view": ["QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT", "VIEWER"],
  "defect:create": ["QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT"],
  "defect:triage": ["QA_LEAD"],
  "defect:delete": ["QA_LEAD"],
  "comment:create": ["QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT"],
  "regression:view": ["QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT", "VIEWER"],
  "regression:manage": ["QA_LEAD"],
  "ai:regression_select": ["QA_LEAD"],
  "analytics:view": ["QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT", "VIEWER"],
  "report:create_share": ["QA_LEAD", "PRODUCT"],
  "attachment:upload": ["QA_LEAD", "QA_ENGINEER", "DEVELOPER", "PRODUCT"],
} as const satisfies Record<string, readonly ProjectRole[]>;

export type OrgPermission = keyof typeof ORG_PERMISSIONS;
export type ProjectPermission = keyof typeof PROJECT_PERMISSIONS;
export type Permission = OrgPermission | ProjectPermission;

export type Actor = {
  orgRole: OrgRole;
  /** Project role for the project being accessed, if any. */
  projectRole?: ProjectRole;
};

function isOrgPermission(p: Permission): p is OrgPermission {
  return p in ORG_PERMISSIONS;
}

/**
 * Owners and Admins can do everything inside their organization except actions
 * reserved for Owners. Members and Viewers act through their project role;
 * an org Viewer never gets more than project Viewer rights.
 */
export function can(actor: Actor, permission: Permission): boolean {
  if (isOrgPermission(permission)) {
    return (ORG_PERMISSIONS[permission] as readonly OrgRole[]).includes(actor.orgRole);
  }
  if (actor.orgRole === "OWNER" || actor.orgRole === "ADMIN") return true;
  if (!actor.projectRole) return false;
  const role: ProjectRole = actor.orgRole === "VIEWER" ? "VIEWER" : actor.projectRole;
  return (PROJECT_PERMISSIONS[permission] as readonly ProjectRole[]).includes(role);
}

export const ALL_PERMISSIONS = [
  ...Object.keys(ORG_PERMISSIONS),
  ...Object.keys(PROJECT_PERMISSIONS),
] as Permission[];
