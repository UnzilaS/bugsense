"use client"

import * as React from "react"
import type { Can, UserRef } from "@/shared/types"
import type { OrgRole } from "@/core/rbac/permissions"
import { UserAvatar } from "@/components/patterns/primitives"

/**
 * Workspace context: the signed-in user, the current organization, its members and
 * the projects the user can see. Loaded once by the (app) layout from the backend
 * (organization + projects modules) and shared by the shell and every page.
 */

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
  membershipId: string | null
  status: "active" | "invited" | "deactivated"
  lastActive: string | null
}

export type WorkspaceProject = { key: string; name: string; color: string; starred: boolean }

export type Workspace = {
  me: Person
  org: { id: string; name: string; slug: string }
  organizations: { id: string; name: string; slug: string; role: OrgRole }[]
  role: OrgRole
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
export function toPerson(ref: UserRef & Partial<Pick<Person, "email" | "title" | "role" | "orgRole" | "membershipId" | "status" | "lastActive">>): Person {
  return {
    email: "",
    title: "",
    role: "",
    orgRole: null,
    membershipId: null,
    status: "active",
    lastActive: null,
    ...ref,
    avatarUrl: ref.avatarUrl ?? null,
    color: colorFor(ref.id),
  }
}

const unknownPerson = (id: string): Person => toPerson({ id, name: "Former member", initials: "?" })

const WorkspaceContext = React.createContext<Workspace | null>(null)

export function WorkspaceProvider({ value, children }: { value: Workspace; children: React.ReactNode }) {
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace() {
  const ws = React.useContext(WorkspaceContext)
  if (!ws) throw new Error("useWorkspace must be used inside the (app) layout")
  return ws
}

/** Lookup function for people in the current organization: `const person = usePeople(); person(id).name`. */
export function usePeople() {
  const { people } = useWorkspace()
  return React.useMemo(() => {
    const map = new Map(people.map((p) => [p.id, p]))
    return (id: string | null | undefined) => (id && map.get(id)) || unknownPerson(id ?? "none")
  }, [people])
}

/** Avatar for a user id; usable inside table cell renderers. */
export function PersonAvatar({ id, ...rest }: { id: string | null | undefined } & Omit<React.ComponentProps<typeof UserAvatar>, "user">) {
  const person = usePeople()
  if (!id) return <span className="text-caption text-muted-foreground">Unassigned</span>
  return <UserAvatar user={person(id)} {...rest} />
}

export function PersonName({ id }: { id: string | null | undefined }) {
  const person = usePeople()
  return <>{id ? person(id).name : "Unassigned"}</>
}
