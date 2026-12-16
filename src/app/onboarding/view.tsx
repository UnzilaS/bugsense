"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useClerk, useOrganizationList } from "@clerk/nextjs"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  FolderKanban,
  Loader2,
  LogOut,
  Mail,
  PartyPopper,
  Plus,
  Rocket,
  Settings2,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Logo } from "@/components/brand/logo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Field } from "@/components/patterns/primitives"
import { useClerkEnabled } from "@/components/providers"
import { useAuthActions } from "@/components/auth/auth-actions"
import { FormError } from "@/components/auth/auth-ui"
import {
  CADENCES,
  FRAMEWORKS,
  INDUSTRIES,
  METHODOLOGIES,
  PLATFORMS,
  PRIORITIES,
  PROJECT_COLORS,
  TEAM_SIZES,
  TIMEZONES,
  suggestProjectKey,
} from "@/components/workspace/options"
import {
  createWorkspaceAction,
  inviteMemberAction,
  setOnboardingProgressAction,
  updateOrganizationAction,
} from "@/modules/organization/actions"
import { createProjectAction } from "@/modules/projects/actions"
import { WORKSPACE_ROLES, workspaceRoleMeta, type WorkspaceRole } from "@/core/rbac/workspace-roles"
import type { OnboardingStep, OrgProfile, TestingPreferences } from "@/modules/organization/schemas"

export type OnboardingState = {
  user: { name: string; firstName: string; email: string }
  clerk: boolean
  step: OnboardingStep
  org: { name: string; slug: string; clerkOrgId: string | null; profile: OrgProfile; testing: TestingPreferences | null } | null
  hasProject: boolean
  isNew: boolean
}

const STEPS: { key: OnboardingStep; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "welcome", label: "Welcome", icon: Sparkles },
  { key: "workspace", label: "Create workspace", icon: Building2 },
  { key: "details", label: "Organization details", icon: Settings2 },
  { key: "project", label: "First project", icon: FolderKanban },
  { key: "invite", label: "Invite your team", icon: Users },
  { key: "preferences", label: "Testing preferences", icon: Check },
  { key: "done", label: "Enter dashboard", icon: Rocket },
]

const indexOf = (s: OnboardingStep) => STEPS.findIndex((x) => x.key === s)

export function OnboardingView({ initial }: { initial: OnboardingState }) {
  const router = useRouter()
  const [step, setStep] = React.useState<OnboardingStep>(initial.step)
  const [org, setOrg] = React.useState(initial.org)
  const [summary, setSummary] = React.useState({ project: initial.hasProject ? "your project" : "", invites: 0 })
  const current = indexOf(step)

  /** Move on and remember where we are, so a refresh or a later visit resumes here. */
  const go = async (next: OnboardingStep) => {
    setStep(next)
    if (org && next !== "welcome" && next !== "workspace") {
      await setOnboardingProgressAction({ step: next })
    }
  }

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="relative hidden flex-col gap-10 overflow-hidden border-r border-border bg-sidebar px-8 py-10 lg:flex">
        <div aria-hidden className="pointer-events-none absolute -top-40 -left-40 size-96 rounded-full bg-primary/15 blur-3xl" />
        <Logo className="relative" />
        <ol className="relative flex flex-col gap-1" aria-label="Setup steps">
          {STEPS.map((s, i) => {
            const done = i < current
            const active = i === current
            return (
              <li key={s.key} aria-current={active ? "step" : undefined} className={cn("flex items-center gap-3 rounded-lg px-2.5 py-2 text-body-sm transition-colors", active && "bg-sidebar-accent text-foreground", !active && "text-muted-foreground")}>
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border text-caption font-semibold transition-colors", done && "border-primary bg-primary text-primary-foreground", active && "border-primary text-primary", !done && !active && "border-border")}>
                  {done ? <Check className="size-3.5" /> : i + 1}
                </span>
                {s.label}
              </li>
            )
          })}
        </ol>
        <SignOutLink className="relative mt-auto" />
      </aside>

      <main className="flex min-h-dvh flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 lg:hidden">
          <Logo />
          <span className="text-caption text-muted-foreground">Step {current + 1} of {STEPS.length}</span>
        </div>
        <div className="h-1 w-full bg-border/60 lg:hidden" aria-hidden>
          <div className="h-full bg-primary transition-[width] duration-500" style={{ width: `${((current + 1) / STEPS.length) * 100}%` }} />
        </div>
        <div className="flex flex-1 items-start justify-center px-5 py-10 sm:px-10 lg:items-center">
          <div className="w-full max-w-xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {step === "welcome" && <WelcomeStep state={initial} onNext={() => go("workspace")} />}
                {step === "workspace" && (
                  <WorkspaceStep
                    isNew={initial.isNew}
                    onBack={initial.isNew ? () => router.back() : () => setStep("welcome")}
                    onCreated={(o) => {
                      setOrg({ ...o, profile: {}, testing: null })
                      setStep("details")
                    }}
                  />
                )}
                {step === "details" && org && <DetailsStep org={org} onSaved={(profile) => { setOrg({ ...org, profile }); void go("project") }} />}
                {step === "project" && (
                  <ProjectStep
                    onBack={() => setStep("details")}
                    onDone={(name) => { if (name) setSummary((s) => ({ ...s, project: name })); void go("invite") }}
                  />
                )}
                {step === "invite" && (
                  <InviteStep
                    clerk={initial.clerk}
                    onBack={() => setStep("project")}
                    onDone={(count) => { setSummary((s) => ({ ...s, invites: count })); void go("preferences") }}
                  />
                )}
                {step === "preferences" && org && (
                  <PreferencesStep initial={org.testing} onBack={() => setStep("invite")} onSaved={(testing) => { setOrg({ ...org, testing }); void go("done") }} />
                )}
                {step === "done" && org && <DoneStep orgName={org.name} summary={summary} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  )
}

// ------------------------------------------------------------------ shared bits

function StepHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-2">
      <p className="text-micro text-primary uppercase">{eyebrow}</p>
      <h1 className="text-heading-1 text-foreground">{title}</h1>
      {description && <p className="text-body text-muted-foreground">{description}</p>}
    </div>
  )
}

function StepActions({ onBack, children, onSkip, skipLabel = "Skip for now" }: { onBack?: () => void; children: React.ReactNode; onSkip?: () => void; skipLabel?: string }) {
  return (
    <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
      {onBack ? <Button type="button" variant="ghost" onClick={onBack}><ArrowLeft /> Back</Button> : <span />}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        {onSkip && <Button type="button" variant="ghost" onClick={onSkip}>{skipLabel}</Button>}
        {children}
      </div>
    </div>
  )
}

function NextButton({ pending, children = "Continue", ...props }: React.ComponentProps<typeof Button> & { pending?: boolean }) {
  return (
    <Button type="submit" size="lg" disabled={pending || props.disabled} aria-busy={pending} {...props}>
      {pending ? <Loader2 className="animate-spin" /> : null}
      {children}
      {!pending && <ArrowRight />}
    </Button>
  )
}

function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-body-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
        selected ? "border-primary bg-primary/12 text-foreground" : "border-border text-muted-foreground hover:border-border-strong hover:text-foreground",
      )}
    >
      {selected && <Check className="size-3.5 text-primary" />}
      {children}
    </button>
  )
}

function SignOutLink({ className }: { className?: string }) {
  const { signOut } = useAuthActions()
  return (
    <button type="button" onClick={() => void signOut()} className={cn("flex items-center gap-2 text-body-sm text-muted-foreground hover:text-foreground", className)}>
      <LogOut className="size-4" /> Sign out
    </button>
  )
}

// ------------------------------------------------------------------ 1. welcome

function WelcomeStep({ state, onNext }: { state: OnboardingState; onNext: () => void }) {
  const items = [
    { icon: Building2, text: "Create your workspace and add a few details" },
    { icon: FolderKanban, text: "Set up your first project" },
    { icon: Users, text: "Invite QA leads, engineers and developers" },
    { icon: Settings2, text: "Tell us how you test, so defaults fit your team" },
  ]
  return (
    <div>
      <motion.span
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        className="mb-6 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-primary to-info text-primary-foreground shadow-lg shadow-primary/25"
      >
        <Sparkles className="size-6" />
      </motion.span>
      <StepHeader eyebrow="Welcome" title={`Welcome to BugSense, ${state.user.firstName}`} description="Let's get your team set up. It takes about two minutes, and you can change everything later." />
      {state.clerk && <PendingInvitations />}
      <ul className="mb-2 grid gap-3">
        {items.map((it, i) => (
          <motion.li
            key={it.text}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 * i + 0.1 }}
            className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-body-sm text-foreground"
          >
            <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary"><it.icon className="size-4" /></span>
            {it.text}
          </motion.li>
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); onNext() }}>
        <StepActions>
          <NextButton autoFocus>Get started</NextButton>
        </StepActions>
      </form>
    </div>
  )
}

/** Invitations waiting for this person (Clerk): join a team instead of creating a workspace. */
function PendingInvitations() {
  const router = useRouter()
  const clerk = useClerk()
  const { isLoaded, userInvitations } = useOrganizationList({ userInvitations: { status: "pending" } })
  const [busy, setBusy] = React.useState<string | null>(null)
  if (!isLoaded || !userInvitations.data?.length) return null
  return (
    <div className="mb-6 flex flex-col gap-2 rounded-xl border border-primary/30 bg-primary/6 p-4">
      <p className="flex items-center gap-2 text-body-sm font-medium text-foreground"><Mail className="size-4 text-primary" /> You&apos;ve been invited</p>
      {userInvitations.data.map((inv) => (
        <div key={inv.id} className="flex items-center justify-between gap-3 rounded-lg bg-card px-3 py-2">
          <span className="text-body-sm text-foreground">{inv.publicOrganizationData.name}</span>
          <Button
            size="sm"
            disabled={!!busy}
            onClick={async () => {
              setBusy(inv.id)
              try {
                await inv.accept()
                await clerk.setActive({ organization: inv.publicOrganizationData.id })
                toast.success(`You joined ${inv.publicOrganizationData.name}`)
                router.push("/dashboard")
                router.refresh()
              } catch {
                toast.error("Couldn't accept the invitation. Try again.")
                setBusy(null)
              }
            }}
          >
            {busy === inv.id ? <Loader2 className="animate-spin" /> : null} Join
          </Button>
        </div>
      ))}
    </div>
  )
}

// ------------------------------------------------------------------ 2. workspace

function WorkspaceStep({ isNew, onBack, onCreated }: { isNew: boolean; onBack: () => void; onCreated: (org: { name: string; slug: string; clerkOrgId: string | null }) => void }) {
  const router = useRouter()
  const clerkEnabled = useClerkEnabled()
  const { activateClerkOrg } = useAuthActions()
  const [name, setName] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState(false)
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        if (name.trim().length < 2) return setError("Use at least 2 characters.")
        setPending(true)
        const res = await createWorkspaceAction({ name: name.trim() })
        if (!res.ok) {
          setPending(false)
          return setError(res.error.fieldErrors?.name?.[0] ?? res.error.message)
        }
        await activateClerkOrg(res.data.clerkOrgId).catch(() => null)
        toast.success(`${res.data.name} is ready`)
        setPending(false)
        onCreated(res.data)
        router.refresh()
      }}
    >
      <StepHeader
        eyebrow={isNew ? "New workspace" : "Step 2"}
        title="Name your workspace"
        description="This is usually your company or team name. Everyone you invite will see it."
      />
      <Field label="Workspace name" htmlFor="ws-name" required error={error ?? undefined}>
        <Input id="ws-name" autoFocus className="h-11 text-body-lg" placeholder="Acme QA" value={name} aria-invalid={!!error} onChange={(e) => { setName(e.target.value); setError(null) }} maxLength={80} />
      </Field>
      {clerkEnabled && <p className="mt-3 text-caption text-muted-foreground">You&apos;ll be its Owner. You can rename it any time in Settings.</p>}
      <StepActions onBack={onBack}>
        <NextButton pending={pending}>Create workspace</NextButton>
      </StepActions>
    </form>
  )
}

// ------------------------------------------------------------------ 3. details

function DetailsStep({ org, onSaved }: { org: NonNullable<OnboardingState["org"]>; onSaved: (p: OrgProfile) => void }) {
  const [profile, setProfile] = React.useState<OrgProfile>({ timezone: guessTimezone(), ...org.profile })
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [pending, setPending] = React.useState(false)
  const set = <K extends keyof OrgProfile>(k: K, v: OrgProfile[K]) => { setProfile((p) => ({ ...p, [k]: v })); setErrors((e) => ({ ...e, [k]: "" })) }
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        const website = profile.website?.trim()
        if (website && !/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(website)) return setErrors({ website: "Use a full URL, like https://acme.com" })
        setPending(true)
        const res = await updateOrganizationAction({ profile: { ...profile, website: website ?? "" } })
        setPending(false)
        if (!res.ok) {
          const fe = res.error.fieldErrors ?? {}
          setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k.replace(/^profile\./, ""), v[0] ?? ""])))
          return toast.error("Couldn't save the details", { description: res.error.message })
        }
        onSaved(profile)
      }}
    >
      <StepHeader eyebrow="Step 3" title={`Tell us about ${org.name}`} description="This helps us tailor templates and AI suggestions. All optional." />
      <div className="grid gap-5">
        <Field label="Industry" htmlFor="od-industry" optional>
          <Select value={profile.industry ?? ""} onValueChange={(v) => set("industry", v)}>
            <SelectTrigger id="od-industry" className="h-10 w-full"><SelectValue placeholder="Choose an industry" /></SelectTrigger>
            <SelectContent>{INDUSTRIES.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-body-sm font-medium text-foreground">Team size <span className="font-normal text-subtle-foreground">(optional)</span></legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Team size">
            {TEAM_SIZES.map((s) => {
              const on = profile.size === s.value
              return (
                <button
                  key={s.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set("size", s.value)}
                  className={cn("flex flex-col items-start gap-0.5 rounded-lg border px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/60", on ? "border-primary bg-primary/10" : "border-border hover:border-border-strong")}
                >
                  <span className="text-body-sm font-medium text-foreground">{s.label}</span>
                  <span className="text-caption text-muted-foreground">{s.hint}</span>
                </button>
              )
            })}
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Website" htmlFor="od-web" optional error={errors.website || undefined}>
            <Input id="od-web" type="url" inputMode="url" placeholder="https://acme.com" value={profile.website ?? ""} aria-invalid={!!errors.website} onChange={(e) => set("website", e.target.value)} />
          </Field>
          <Field label="Time zone" htmlFor="od-tz">
            <Select value={profile.timezone ?? "UTC"} onValueChange={(v) => set("timezone", v)}>
              <SelectTrigger id="od-tz" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{Array.from(new Set([profile.timezone ?? "UTC", ...TIMEZONES])).map((t) => <SelectItem key={t} value={t}>{t.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </div>
      </div>
      <StepActions>
        <NextButton pending={pending} />
      </StepActions>
    </form>
  )
}

function guessTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  } catch {
    return "UTC"
  }
}

// ------------------------------------------------------------------ 4. project

function ProjectStep({ onBack, onDone }: { onBack: () => void; onDone: (name: string | null) => void }) {
  const [name, setName] = React.useState("")
  const [key, setKey] = React.useState("")
  const [keyTouched, setKeyTouched] = React.useState(false)
  const [description, setDescription] = React.useState("")
  const [color, setColor] = React.useState(PROJECT_COLORS[0]!)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [formError, setFormError] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState(false)
  const effectiveKey = keyTouched ? key : suggestProjectKey(name)
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        const next: Record<string, string> = {}
        if (name.trim().length < 2) next.name = "Use at least 2 characters."
        if (!/^[A-Za-z][A-Za-z0-9]{1,9}$/.test(effectiveKey)) next.key = "Use 2–10 letters or digits, starting with a letter."
        setErrors(next)
        if (Object.keys(next).length) return
        setPending(true)
        const res = await createProjectAction({ name: name.trim(), key: effectiveKey.toUpperCase(), description: description.trim() || undefined, color })
        setPending(false)
        if (!res.ok) {
          const fe = res.error.fieldErrors ?? {}
          setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0] ?? ""])))
          if (!Object.keys(fe).length) setFormError(res.error.message)
          return
        }
        toast.success(`${name.trim()} created`)
        onDone(name.trim())
      }}
    >
      <StepHeader eyebrow="Step 4" title="Create your first project" description="A project holds requirements, test cases, runs and defects for one product or app." />
      <FormError message={formError} />
      <div className="mt-1 grid gap-5">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_140px]">
          <Field label="Project name" htmlFor="pj-name" required error={errors.name}>
            <Input id="pj-name" autoFocus placeholder="Payments Platform" value={name} aria-invalid={!!errors.name} onChange={(e) => { setName(e.target.value); setErrors((x) => ({ ...x, name: "" })) }} maxLength={80} />
          </Field>
          <Field label="Key" htmlFor="pj-key" required error={errors.key} hint="Prefix for IDs, like PAY-12">
            <Input id="pj-key" className="font-mono uppercase" value={effectiveKey} aria-invalid={!!errors.key} onChange={(e) => { setKeyTouched(true); setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10)); setErrors((x) => ({ ...x, key: "" })) }} />
          </Field>
        </div>
        <Field label="Description" htmlFor="pj-desc" optional>
          <Textarea id="pj-desc" placeholder="What are you testing?" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
        </Field>
        <fieldset>
          <legend className="mb-2 text-body-sm font-medium text-foreground">Color</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Project color">
            {PROJECT_COLORS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)} className={cn("grid size-8 place-items-center rounded-full outline-none ring-offset-2 ring-offset-background transition focus-visible:ring-2 focus-visible:ring-ring", color === c && "ring-2 ring-foreground/70")} style={{ background: c }}>
                {color === c && <Check className="size-4 text-[#0B0D12]" />}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      <StepActions onBack={onBack} onSkip={() => onDone(null)}>
        <NextButton pending={pending}>Create project</NextButton>
      </StepActions>
    </form>
  )
}

// ------------------------------------------------------------------ 5. invite

type InviteRow = { id: number; email: string; role: WorkspaceRole; error?: string }

function InviteStep({ clerk, onBack, onDone }: { clerk: boolean; onBack: () => void; onDone: (count: number) => void }) {
  const [rows, setRows] = React.useState<InviteRow[]>([
    { id: 1, email: "", role: "QA_LEAD" },
    { id: 2, email: "", role: "QA_ENGINEER" },
    { id: 3, email: "", role: "DEVELOPER" },
  ])
  const [pending, setPending] = React.useState(false)
  const update = (id: number, patch: Partial<InviteRow>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        const filled = rows.filter((r) => r.email.trim())
        if (!filled.length) return onDone(0)
        const seen = new Set<string>()
        let bad = false
        const checked = rows.map((r) => {
          const email = r.email.trim().toLowerCase()
          if (!email) return { ...r, error: undefined }
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { bad = true; return { ...r, error: "Enter a valid email address." } }
          if (seen.has(email)) { bad = true; return { ...r, error: "This email is listed twice." } }
          seen.add(email)
          return { ...r, error: undefined }
        })
        setRows(checked)
        if (bad) return
        setPending(true)
        const results = await Promise.all(filled.map((r) => inviteMemberAction({ email: r.email.trim().toLowerCase(), role: r.role })))
        setPending(false)
        const failed = results.map((res, i) => ({ res, row: filled[i]! })).filter((x) => !x.res.ok)
        const sent = results.length - failed.length
        if (failed.length) {
          setRows((r) => r.map((x) => {
            const f = failed.find((y) => y.row.id === x.id)
            return f && !f.res.ok ? { ...x, error: f.res.error.message } : x
          }))
          if (sent) toast.success(`${sent} invite${sent > 1 ? "s" : ""} sent`, { description: "Fix the highlighted rows or skip them." })
          return
        }
        toast.success(`${sent} invite${sent > 1 ? "s" : ""} sent`)
        onDone(sent)
      }}
    >
      <StepHeader
        eyebrow="Step 5"
        title="Invite your team"
        description={clerk ? "We'll email each person a link to join. Pick the role they'll have in every project." : "Without Clerk keys no email is sent, but invites are saved and show as pending."}
      />
      <div className="flex flex-col gap-3">
        {rows.map((r, i) => (
          <div key={r.id} className="flex flex-col gap-1">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                aria-label={`Email ${i + 1}`}
                type="email"
                placeholder="teammate@company.com"
                value={r.email}
                aria-invalid={!!r.error}
                onChange={(e) => update(r.id, { email: e.target.value, error: undefined })}
                className="h-10 sm:flex-1"
              />
              <div className="flex gap-2">
                <Select value={r.role} onValueChange={(v) => update(r.id, { role: v as WorkspaceRole })}>
                  <SelectTrigger aria-label={`Role ${i + 1}`} className="h-10 w-full sm:w-52"><SelectValue /></SelectTrigger>
                  <SelectContent>{WORKSPACE_ROLES.map((role) => <SelectItem key={role} value={role}>{workspaceRoleMeta[role].label}</SelectItem>)}</SelectContent>
                </Select>
                <Button type="button" variant="ghost" size="icon-lg" aria-label={`Remove row ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))}><Trash2 /></Button>
              </div>
            </div>
            {r.error && <p role="alert" className="text-caption text-danger-foreground">{r.error}</p>}
          </div>
        ))}
        <Button type="button" variant="outline" className="self-start" disabled={rows.length >= 10} onClick={() => setRows((x) => [...x, { id: Date.now(), email: "", role: "QA_ENGINEER" }])}><Plus /> Add another</Button>
      </div>
      <StepActions onBack={onBack} onSkip={() => onDone(0)}>
        <NextButton pending={pending}>Send invites</NextButton>
      </StepActions>
    </form>
  )
}

// ------------------------------------------------------------------ 6. preferences

const defaultTesting: TestingPreferences = { methodologies: ["MANUAL", "REGRESSION"], frameworks: [], platforms: ["WEB"], defaultPriority: "MEDIUM", releaseCadence: "BIWEEKLY", aiAssist: true }

function PreferencesStep({ initial, onBack, onSaved }: { initial: TestingPreferences | null; onBack: () => void; onSaved: (t: TestingPreferences) => void }) {
  const [prefs, setPrefs] = React.useState<TestingPreferences>(initial ?? defaultTesting)
  const [pending, setPending] = React.useState(false)
  const [custom, setCustom] = React.useState("")
  const toggle = <K extends "methodologies" | "platforms" | "frameworks">(k: K, v: TestingPreferences[K][number]) =>
    setPrefs((p) => {
      const list = p[k] as string[]
      return { ...p, [k]: list.includes(v) ? list.filter((x) => x !== v) : [...list, v] }
    })
  const frameworks = Array.from(new Set([...FRAMEWORKS, ...prefs.frameworks]))
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        setPending(true)
        const res = await updateOrganizationAction({ testing: prefs })
        setPending(false)
        if (!res.ok) return toast.error("Couldn't save your preferences", { description: res.error.message })
        onSaved(prefs)
      }}
    >
      <StepHeader eyebrow="Step 6" title="How does your team test?" description="We use this for project defaults, templates and AI suggestions." />
      <div className="flex flex-col gap-7">
        <section className="flex flex-col gap-2.5">
          <h2 className="text-body-sm font-medium text-foreground">Testing approaches</h2>
          <div className="flex flex-wrap gap-2">{METHODOLOGIES.map((m) => <Chip key={m.value} selected={prefs.methodologies.includes(m.value)} onClick={() => toggle("methodologies", m.value)}>{m.label}</Chip>)}</div>
        </section>
        <section className="flex flex-col gap-2.5">
          <h2 className="text-body-sm font-medium text-foreground">Platforms you ship</h2>
          <div className="flex flex-wrap gap-2">{PLATFORMS.map((m) => <Chip key={m.value} selected={prefs.platforms.includes(m.value)} onClick={() => toggle("platforms", m.value)}>{m.label}</Chip>)}</div>
        </section>
        <section className="flex flex-col gap-2.5">
          <h2 className="text-body-sm font-medium text-foreground">Tools and frameworks <span className="font-normal text-subtle-foreground">(optional)</span></h2>
          <div className="flex flex-wrap gap-2">{frameworks.map((f) => <Chip key={f} selected={prefs.frameworks.includes(f)} onClick={() => toggle("frameworks", f)}>{f}</Chip>)}</div>
          <div className="flex max-w-sm gap-2">
            <Input aria-label="Add another tool" placeholder="Add another tool" value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const v = custom.trim(); if (v && !prefs.frameworks.includes(v) && prefs.frameworks.length < 12) setPrefs((p) => ({ ...p, frameworks: [...p.frameworks, v.slice(0, 40)] })); setCustom("") } }} />
          </div>
        </section>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Default priority for new cases" htmlFor="pf-priority">
            <Select value={prefs.defaultPriority} onValueChange={(v) => setPrefs((p) => ({ ...p, defaultPriority: v as TestingPreferences["defaultPriority"] }))}>
              <SelectTrigger id="pf-priority" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Release cadence" htmlFor="pf-cadence">
            <Select value={prefs.releaseCadence ?? ""} onValueChange={(v) => setPrefs((p) => ({ ...p, releaseCadence: v as TestingPreferences["releaseCadence"] }))}>
              <SelectTrigger id="pf-cadence" className="w-full"><SelectValue placeholder="Choose one" /></SelectTrigger>
              <SelectContent>{CADENCES.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </div>
        <label className="flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-4">
          <span className="flex flex-col gap-0.5">
            <span className="flex items-center gap-1.5 text-body-sm font-medium text-foreground"><Sparkles className="size-4 text-primary" /> AI assistance</span>
            <span className="text-caption text-muted-foreground">Suggest test cases, edge cases and regression picks. Drafts always wait for a human review.</span>
          </span>
          <Switch checked={prefs.aiAssist} onCheckedChange={(v) => setPrefs((p) => ({ ...p, aiAssist: v }))} aria-label="AI assistance" />
        </label>
      </div>
      <StepActions onBack={onBack}>
        <NextButton pending={pending}>Save preferences</NextButton>
      </StepActions>
    </form>
  )
}

// ------------------------------------------------------------------ 7. done

function DoneStep({ orgName, summary }: { orgName: string; summary: { project: string; invites: number } }) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const lines = [
    `Workspace ${orgName} is ready`,
    summary.project ? `First project created` : "Create a project any time from Projects",
    summary.invites ? `${summary.invites} teammate${summary.invites > 1 ? "s" : ""} invited` : "Invite teammates any time from Team",
    "Testing preferences saved",
  ]
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setPending(true)
        const res = await setOnboardingProgressAction({ step: "done", complete: true })
        if (!res.ok) {
          setPending(false)
          return toast.error("Couldn't finish setup", { description: res.error.message })
        }
        toast.success("You're all set", { description: `Welcome to ${orgName}.` })
        router.push("/dashboard")
        router.refresh()
      }}
    >
      <motion.span
        initial={{ scale: 0.5, rotate: -12, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 240, damping: 14 }}
        className="mb-6 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-success to-info text-[#0B0D12] shadow-lg shadow-success/25"
      >
        <PartyPopper className="size-6" />
      </motion.span>
      <StepHeader eyebrow="All set" title="Your workspace is ready" description="Here's what we set up. Your dashboard fills in as your team adds tests and runs." />
      <ul className="grid gap-2.5">
        {lines.map((l, i) => (
          <motion.li key={l} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 * i + 0.15 }} className="flex items-center gap-3 text-body text-foreground">
            <span className="grid size-6 place-items-center rounded-full bg-success/15 text-success"><Check className="size-3.5" /></span>
            {l}
          </motion.li>
        ))}
      </ul>
      <StepActions>
        <NextButton pending={pending} autoFocus>Enter dashboard</NextButton>
      </StepActions>
    </form>
  )
}
