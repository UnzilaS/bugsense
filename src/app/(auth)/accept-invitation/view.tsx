"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSignIn, useSignUp } from "@clerk/nextjs"
import { toast } from "sonner"
import { Loader2, MailOpen, PartyPopper } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  AuthField,
  AuthHeader,
  AuthStep,
  ClerkRequired,
  FormError,
  PASSWORD_MIN_LENGTH,
  PasswordField,
  PasswordStrength,
  SubmitButton,
  clerkMessage,
  isFieldError,
} from "@/components/auth/auth-ui"
import { navigateTo } from "@/components/auth/finalize"

type Props = { ticket: string | null; status: string | null }

/**
 * Landing page for Clerk invitation emails. Clerk adds __clerk_ticket and __clerk_status:
 * sign_up → new person (create an account), sign_in → existing account, complete → already joined.
 */
export function AcceptInvitationView(props: Props) {
  return (
    <ClerkRequired>
      <AcceptFlow {...props} />
    </ClerkRequired>
  )
}

function AcceptFlow({ ticket, status }: Props) {
  if (!ticket && status !== "complete") {
    return (
      <AuthStep stepKey="missing">
        <IconBadge><MailOpen className="size-5" /></IconBadge>
        <AuthHeader title="This invitation link isn't valid" description="It may have expired or already been used. Ask your workspace admin to send a new invite." />
        <Button asChild size="lg" variant="outline"><Link href="/sign-in">Go to sign in</Link></Button>
      </AuthStep>
    )
  }
  if (status === "complete") {
    return (
      <AuthStep stepKey="complete">
        <IconBadge><PartyPopper className="size-5" /></IconBadge>
        <AuthHeader title="You're in" description="You've joined the workspace. It's now in your workspace switcher." />
        <Button asChild size="lg"><Link href="/dashboard">Open BugSense</Link></Button>
      </AuthStep>
    )
  }
  if (status === "sign_in") return <AcceptAsExistingUser ticket={ticket!} />
  return <AcceptAsNewUser ticket={ticket!} />
}

function IconBadge({ children }: { children: React.ReactNode }) {
  return <span className="grid size-11 place-items-center rounded-lg border border-border bg-elevated text-primary">{children}</span>
}

function AcceptAsExistingUser({ ticket }: { ticket: string }) {
  const router = useRouter()
  const { signIn } = useSignIn()
  const [error, setError] = React.useState<string | null>(null)
  const started = React.useRef(false)

  React.useEffect(() => {
    if (started.current) return
    started.current = true
    void (async () => {
      const res = await signIn.ticket({ ticket })
      if (res.error) return setError(clerkMessage(res.error))
      if (signIn.status !== "complete") return setError("Sign in to accept this invitation.")
      const fin = await signIn.finalize({ navigate: navigateTo("/dashboard", router.replace) })
      if (fin.error) return setError(clerkMessage(fin.error))
      toast.success("Invitation accepted", { description: "Welcome to your new workspace." })
    })()
  }, [signIn, ticket, router])

  return (
    <AuthStep stepKey="existing">
      <AuthHeader title="Joining the workspace" description="We're signing you in and accepting your invitation." />
      {error ? (
        <>
          <FormError message={error} />
          <Button asChild size="lg" variant="outline"><Link href="/sign-in">Sign in instead</Link></Button>
        </>
      ) : (
        <p className="flex items-center gap-2 text-body-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> One moment…</p>
      )}
    </AuthStep>
  )
}

type Errors = Partial<Record<"firstName" | "lastName" | "password" | "form", string>>

function AcceptAsNewUser({ ticket }: { ticket: string }) {
  const router = useRouter()
  const { signUp, errors, fetchStatus } = useSignUp()
  const [firstName, setFirstName] = React.useState("")
  const [lastName, setLastName] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [local, setLocal] = React.useState<Errors>({})
  const pending = fetchStatus === "fetching"
  const fieldError = (name: "firstName" | "lastName" | "password", k: keyof Errors) =>
    local[k] ?? (errors.fields[name] ? clerkMessage(errors.fields[name]) : null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: Errors = {}
    if (!firstName.trim()) next.firstName = "Enter your first name."
    if (!lastName.trim()) next.lastName = "Enter your last name."
    if (password.length < PASSWORD_MIN_LENGTH) next.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`
    setLocal(next)
    if (Object.values(next).some(Boolean)) return
    // The invitation proves the email address, so no verification code is needed.
    const res = await signUp.create({ strategy: "ticket", ticket, firstName: firstName.trim(), lastName: lastName.trim(), password })
    if (res.error) {
      if (!isFieldError(res.error, ["firstName", "lastName", "password"])) setLocal({ form: clerkMessage(res.error) ?? undefined })
      return
    }
    if (signUp.status !== "complete") return setLocal({ form: "We couldn't finish creating your account. Try the link again." })
    const fin = await signUp.finalize({ navigate: navigateTo("/dashboard", router.replace) })
    if (fin.error) return setLocal({ form: clerkMessage(fin.error) ?? undefined })
    toast.success("Welcome to BugSense", { description: "Your account is ready and you've joined the workspace." })
  }

  return (
    <AuthStep stepKey="new">
      <IconBadge><MailOpen className="size-5" /></IconBadge>
      <AuthHeader title="Accept your invitation" description="Create your account to join your team on BugSense." />
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <FormError message={local.form} />
        <div className="grid gap-4 sm:grid-cols-2">
          <AuthField id="firstName" label="First name" autoComplete="given-name" autoFocus value={firstName} onChange={(e) => { setFirstName(e.target.value); setLocal({}) }} error={fieldError("firstName", "firstName")} />
          <AuthField id="lastName" label="Last name" autoComplete="family-name" value={lastName} onChange={(e) => { setLastName(e.target.value); setLocal({}) }} error={fieldError("lastName", "lastName")} />
        </div>
        <div className="flex flex-col gap-2.5">
          <PasswordField id="password" label="Password" autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); setLocal({}) }} error={fieldError("password", "password")} />
          <PasswordStrength password={password} />
        </div>
        <div id="clerk-captcha" />
        <SubmitButton pending={pending} pendingLabel="Joining…">Create account and join</SubmitButton>
      </form>
    </AuthStep>
  )
}
