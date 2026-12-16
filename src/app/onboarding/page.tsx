import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { connection } from "next/server"
import { Loader2 } from "lucide-react"
import { getServiceContext, NoWorkspaceError, requireUser } from "@/server/auth/session"
import { AppError } from "@/core/errors"
import { isClerkConfigured } from "@/env"
import { prisma } from "@/server/db/client"
import { ONBOARDING_STEPS, type OnboardingStep, type OrgProfile, type TestingPreferences } from "@/modules/organization/schemas"
import { AuthActionsProvider } from "@/components/auth/auth-actions"
import { OnboardingView, type OnboardingState } from "./view"

export const metadata: Metadata = { title: "Set up your workspace" }

async function loadState(startNew: boolean): Promise<OnboardingState> {
  await connection()
  let user
  try {
    user = await requireUser()
  } catch (err) {
    if (err instanceof AppError && err.code === "UNAUTHENTICATED") redirect(isClerkConfigured() ? "/sign-in?redirect_url=/onboarding" : "/dashboard")
    throw err
  }
  const firstName = user.name.split(" ")[0] ?? user.name
  const base = { user: { name: user.name, firstName, email: user.email }, clerk: isClerkConfigured() }

  if (startNew) return { ...base, step: "workspace", org: null, hasProject: false, isNew: true }

  let ctx
  try {
    ctx = await getServiceContext()
  } catch (err) {
    if (err instanceof NoWorkspaceError) return { ...base, step: "welcome", org: null, hasProject: false, isNew: false }
    throw err
  }
  const org = await prisma.organization.findUniqueOrThrow({
    where: { id: ctx.actor.organizationId },
    select: { name: true, slug: true, clerkOrgId: true, settings: true },
  })
  const settings = (org.settings ?? {}) as { onboarding?: { step: OnboardingStep; completedAt: string | null }; profile?: OrgProfile; testing?: TestingPreferences }
  const progress = settings.onboarding
  // Finished (or an organization that predates onboarding), or not the owner: nothing to set up here.
  if (!progress || progress.completedAt || ctx.actor.orgRole !== "OWNER") redirect("/dashboard")
  const step = (ONBOARDING_STEPS as readonly string[]).includes(progress.step) ? progress.step : "details"
  const projects = await ctx.db.project.count({ where: { deletedAt: null } })
  return {
    ...base,
    step,
    org: { name: org.name, slug: org.slug, clerkOrgId: org.clerkOrgId, profile: settings.profile ?? {}, testing: settings.testing ?? null },
    hasProject: projects > 0,
    isNew: false,
  }
}

async function Onboarding({ searchParams }: { searchParams: PageProps<"/onboarding">["searchParams"] }) {
  const sp = await searchParams
  const state = await loadState(sp.new === "1")
  return <OnboardingView initial={state} />
}

export default function OnboardingPage(props: PageProps<"/onboarding">) {
  return (
    <AuthActionsProvider>
      <Suspense
        fallback={
          <main className="grid min-h-dvh place-items-center bg-background">
            <Loader2 className="size-5 animate-spin text-muted-foreground" aria-label="Loading" />
          </main>
        }
      >
        <Onboarding searchParams={props.searchParams} />
      </Suspense>
    </AuthActionsProvider>
  )
}
