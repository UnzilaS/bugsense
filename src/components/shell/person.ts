import type { Can, UserRef } from "@/shared/types"
import type { OrgRole } from "@/core/rbac/permissions"
import type { WorkspaceRole } from "@/core/rbac/workspace-roles"

/** Plain data helpers shared by server loaders and client components (no "use client" here). */

export type Person = {
  id: string
  name: string
  initials: string
  email: string
  title: string
  color: string
  avatarUrl?: string | null
  role: string
  orgRole: OrgRole | null
  /** Workspace role key (see core/rbac/workspace-roles), e.g. "QA_LEAD" or "OWNER". */
  workspaceRole: WorkspaceRole | "OWNER" | null
  membershipId: string | null
  status: "active" | "invited" | "deactivated"
  lastActive: string | null
}

export type WorkspaceProject = { key: string; name: string; color: string; starred: boolean }

export type Workspace = {
  me: Person
  org: { id: string; name: string; slug: string; clerkOrgId: string | null }
  organizations: { id: string; name: string; slug: string; clerkOrgId: string | null; role: OrgRole }[]
  role: OrgRole
  /** Workspace-wide role label, e.g. "QA Lead" or "Organization Admin". */
  roleLabel: string
  /** A BugSense Super Admin visiting a workspace they do not belong to. */
  isSuperAdmin: boolean
  can: Can
  people: Person[]
  projects: WorkspaceProject[]
  unreadNotifications: number
  /** Only for people allowed to see AI usage (org:view_ai_usage). */
  aiCredits: { used: number; limit: number } | null
}

const PALETTE = ["#8B7CFF", "#38BDF8", "#32C98A", "#F5B94C", "#F06475", "#A78BFA", "#2DD4BF", "#FB923C", "#60A5FA", "#F472B6"]

/** Stable avatar colour for a user id. */
export function colorFor(id: string) {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return PALETTE[h % PALETTE.length]
}

export const orgRoleLabel: Record<OrgRole, string> = { OWNER: "Owner", ADMIN: "Admin", MEMBER: "Member", VIEWER: "Viewer" }

/** Turn a backend UserRef into something the avatar components can draw. */
export function toPerson(ref: UserRef & Partial<Pick<Person, "email" | "title" | "role" | "orgRole" | "workspaceRole" | "membershipId" | "status" | "lastActive">>): Person {
  return {
    email: "",
    title: "",
    role: "",
    orgRole: null,
    workspaceRole: null,
    membershipId: null,
    status: "active",
    lastActive: null,
    ...ref,
    avatarUrl: ref.avatarUrl ?? null,
    color: colorFor(ref.id),
  }
}
