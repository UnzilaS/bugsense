"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useClerk } from "@clerk/nextjs"
import { toast } from "sonner"
import { useClerkEnabled } from "@/components/providers"
import { switchWorkspaceAction } from "@/modules/organization/actions"

type Target = { slug: string; name: string; clerkOrgId?: string | null }

type AuthActions = {
  signOut: () => Promise<void>
  /** Make a workspace active in Clerk (when it has a Clerk org) and on the server, then reload data. */
  switchWorkspace: (target: Target, opts?: { to?: string; quiet?: boolean }) => Promise<boolean>
  /** Make a Clerk organization active in this browser session (no navigation). */
  activateClerkOrg: (clerkOrgId: string | null) => Promise<void>
}

const AuthActionsContext = React.createContext<AuthActions | null>(null)

export function useAuthActions() {
  const ctx = React.useContext(AuthActionsContext)
  if (!ctx) throw new Error("useAuthActions must be used inside <AuthActionsProvider>")
  return ctx
}

/** Provides sign-out and workspace switching, backed by Clerk or the development login. */
export function AuthActionsProvider({ children }: { children: React.ReactNode }) {
  return useClerkEnabled() ? <ClerkActions>{children}</ClerkActions> : <DevActions>{children}</DevActions>
}

function useServerSwitch() {
  const router = useRouter()
  return React.useCallback(
    async (target: Target, opts?: { to?: string; quiet?: boolean }, before?: () => Promise<void>) => {
      if (before) await before()
      const res = await switchWorkspaceAction({ slug: target.slug })
      if (!res.ok) {
        toast.error(res.error.message)
        return false
      }
      if (!opts?.quiet) toast.success(`Switched to ${target.name}`)
      router.push(opts?.to ?? "/dashboard")
      router.refresh()
      return true
    },
    [router],
  )
}

function ClerkActions({ children }: { children: React.ReactNode }) {
  const clerk = useClerk()
  const serverSwitch = useServerSwitch()
  const value = React.useMemo<AuthActions>(
    () => ({
      async signOut() {
        // Forget the selected workspace too, so the next person on this browser starts clean.
        document.cookie = "x-bugsense-org=; path=/; max-age=0; samesite=lax"
        await clerk.signOut({ redirectUrl: "/sign-in" })
        toast.success("You're signed out")
      },
      switchWorkspace: (target, opts) =>
        serverSwitch(target, opts, async () => {
          if (target.clerkOrgId) await clerk.setActive({ organization: target.clerkOrgId })
        }),
      async activateClerkOrg(clerkOrgId) {
        if (clerkOrgId) await clerk.setActive({ organization: clerkOrgId })
      },
    }),
    [clerk, serverSwitch],
  )
  return <AuthActionsContext.Provider value={value}>{children}</AuthActionsContext.Provider>
}

function DevActions({ children }: { children: React.ReactNode }) {
  const serverSwitch = useServerSwitch()
  const value = React.useMemo<AuthActions>(
    () => ({
      async signOut() {
        toast("You're using the development login", {
          description: "Remove AUTH_DEV_USER_EMAIL from .env.local, or add Clerk keys, to sign out for real.",
        })
      },
      switchWorkspace: (target, opts) => serverSwitch(target, opts),
      async activateClerkOrg() {},
    }),
    [serverSwitch],
  )
  return <AuthActionsContext.Provider value={value}>{children}</AuthActionsContext.Provider>
}
