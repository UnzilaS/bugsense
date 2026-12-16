"use client"

import * as React from "react"
import { UserAvatar } from "@/components/patterns/primitives"

/**
 * Workspace context: the signed-in user, the current organization, its members and
 * the projects the user can see. Loaded once by the (app) layout from the backend
 * (organization + projects modules) and shared by the shell and every page.
 */

export { colorFor, orgRoleLabel, toPerson, type Person, type Workspace, type WorkspaceProject } from "./person"
import { toPerson, type Person, type Workspace } from "./person"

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
