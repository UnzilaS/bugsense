"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useSignIn } from "@clerk/nextjs"
import { toast } from "sonner"
import { ArrowLeft, KeyRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  AuthField,
  AuthFooterLink,
  AuthHeader,
  AuthStep,
  ClerkRequired,
  CodeField,
  EMAIL_RE,
  FormError,
  PASSWORD_MIN_LENGTH,
  PasswordField,
  PasswordStrength,
  ResendCode,
  SubmitButton,
  clerkMessage,
  isFieldError,
} from "@/components/auth/auth-ui"
import { navigateTo } from "@/components/auth/finalize"

export function ForgotPasswordView() {
  return (
    <ClerkRequired>
      <ResetFlow />
    </ClerkRequired>
  )
}

type Errors = Partial<Record<"email" | "code" | "password" | "confirm" | "form", string>>

/** Forgot password → email code → choose a new password → signed in. */
function ResetFlow() {
  const router = useRouter()
  const { signIn, errors, fetchStatus } = useSignIn()
  const [step, setStep] = React.useState<"email" | "code" | "password">("email")
  const [email, setEmail] = React.useState("")
  const [code, setCode] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [confirm, setConfirm] = React.useState("")
  const [signOutOthers, setSignOutOthers] = React.useState(true)
  const [local, setLocal] = React.useState<Errors>({})
  const pending = fetchStatus === "fetching"
  const fieldError = (name: "identifier" | "code" | "password", k: keyof Errors) =>
    local[k] ?? (errors.fields[name] ? clerkMessage(errors.fields[name]) : null)

  const sendCode = async () => {
    const res = await signIn.resetPasswordEmailCode.sendCode()
    if (res.error) {
      setLocal({ form: clerkMessage(res.error) ?? undefined })
      return false
    }
    return true
  }

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!EMAIL_RE.test(email.trim())) return setLocal({ email: "Enter a valid email address." })
    setLocal({})
    const created = await signIn.create({ identifier: email.trim() })
    if (created.error) {
      if (!isFieldError(created.error, ["identifier"])) setLocal({ form: clerkMessage(created.error) ?? undefined })
      return
    }
    if (await sendCode()) {
      setStep("code")
      toast.success("Reset code sent", { description: `Check ${email.trim()} for a 6-digit code.` })
    }
  }

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (code.length < 6) return setLocal({ code: "Enter the 6-digit code." })
    setLocal({})
    const res = await signIn.resetPasswordEmailCode.verifyCode({ code })
    if (res.error) {
      if (!isFieldError(res.error, ["code"])) setLocal({ form: clerkMessage(res.error) ?? undefined })
      return
    }
    setStep("password")
  }

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: Errors = {}
    if (password.length < PASSWORD_MIN_LENGTH) next.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`
    if (confirm !== password) next.confirm = "The passwords don't match."
    setLocal(next)
    if (next.password || next.confirm) return
    const res = await signIn.resetPasswordEmailCode.submitPassword({ password, signOutOfOtherSessions: signOutOthers })
    if (res.error) {
      if (!isFieldError(res.error, ["password"])) setLocal({ form: clerkMessage(res.error) ?? undefined })
      return
    }
    if (signIn.status === "complete") {
      const fin = await signIn.finalize({ navigate: navigateTo("/dashboard", router.replace) })
      if (fin.error) return setLocal({ form: clerkMessage(fin.error) ?? undefined })
      toast.success("Password updated", { description: "You're signed in with your new password." })
      return
    }
    // Two-step verification is on: the new password is saved, finish signing in normally.
    toast.success("Password updated", { description: "Sign in with your new password to continue." })
    router.replace("/sign-in")
  }

  if (step === "code") {
    return (
      <AuthStep stepKey="code">
        <AuthHeader title="Check your email" description={<>If an account exists for <span className="font-medium text-foreground">{email.trim()}</span>, we sent it a 6-digit reset code.</>} />
        <form onSubmit={submitCode} className="flex flex-col gap-5" noValidate>
          <FormError message={local.form} />
          <CodeField id="code" label="Reset code" value={code} onChange={(v) => { setCode(v); setLocal({}) }} autoFocus error={fieldError("code", "code")} />
          <SubmitButton pending={pending} pendingLabel="Checking…">Continue</SubmitButton>
        </form>
        <ResendCode onResend={async () => { const ok = await sendCode(); if (ok) toast.success("New code sent"); return ok }} />
        <Button variant="ghost" onClick={() => { setCode(""); setLocal({}); setStep("email") }}><ArrowLeft /> Use a different email</Button>
      </AuthStep>
    )
  }

  if (step === "password") {
    return (
      <AuthStep stepKey="password">
        <AuthHeader title="Choose a new password" description="Pick something you haven't used for BugSense before." />
        <form onSubmit={submitPassword} className="flex flex-col gap-5" noValidate>
          <FormError message={local.form} />
          <div className="flex flex-col gap-2.5">
            <PasswordField id="password" label="New password" autoComplete="new-password" autoFocus value={password} onChange={(e) => { setPassword(e.target.value); setLocal({}) }} error={fieldError("password", "password")} />
            <PasswordStrength password={password} />
          </div>
          <PasswordField id="confirm" label="Confirm new password" autoComplete="new-password" value={confirm} onChange={(e) => { setConfirm(e.target.value); setLocal((l) => ({ ...l, confirm: undefined })) }} error={local.confirm} />
          <div className="flex items-start gap-2.5">
            <Checkbox id="signout-others" checked={signOutOthers} onCheckedChange={(v) => setSignOutOthers(v === true)} className="mt-0.5" />
            <Label htmlFor="signout-others" className="flex flex-col items-start gap-0.5 text-body-sm font-normal text-foreground">
              Sign out of all other devices
              <span className="text-caption text-muted-foreground">Recommended if you think someone else knows your password.</span>
            </Label>
          </div>
          <SubmitButton pending={pending} pendingLabel="Saving…">Reset password and sign in</SubmitButton>
        </form>
      </AuthStep>
    )
  }

  return (
    <AuthStep stepKey="email">
      <span className="grid size-11 place-items-center rounded-lg border border-border bg-elevated text-primary"><KeyRound className="size-5" /></span>
      <AuthHeader title="Forgot your password?" description="Enter the email you use for BugSense and we'll send you a code to reset it." />
      <form onSubmit={submitEmail} className="flex flex-col gap-5" noValidate>
        <FormError message={local.form} />
        <AuthField id="email" label="Work email" type="email" autoComplete="email" autoFocus placeholder="you@company.com" value={email} onChange={(e) => { setEmail(e.target.value); setLocal({}) }} error={fieldError("identifier", "email")} />
        <SubmitButton pending={pending} pendingLabel="Sending code…">Send reset code</SubmitButton>
      </form>
      <AuthFooterLink href="/sign-in" label="Back to sign in">Remembered it?</AuthFooterLink>
    </AuthStep>
  )
}
