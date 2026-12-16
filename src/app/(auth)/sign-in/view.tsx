"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useSignIn } from "@clerk/nextjs"
import { toast } from "sonner"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  AuthField,
  AuthFooterLink,
  AuthHeader,
  AuthStep,
  ClerkRequired,
  CodeField,
  EMAIL_RE,
  FormError,
  PasswordField,
  ResendCode,
  SubmitButton,
  clerkMessage,
  isFieldError,
} from "@/components/auth/auth-ui"
import { navigateTo, safeRedirect } from "@/components/auth/finalize"
import { SocialButtons } from "@/components/auth/social"

export function SignInView() {
  return (
    <ClerkRequired>
      <SignInFlow />
    </ClerkRequired>
  )
}

type Step = "credentials" | "email-code" | "totp" | "backup-code"

function SignInFlow() {
  const router = useRouter()
  const { signIn, errors, fetchStatus } = useSignIn()
  const [step, setStep] = React.useState<Step>("credentials")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [code, setCode] = React.useState("")
  const [local, setLocal] = React.useState<{ email?: string; password?: string; code?: string; form?: string }>({})
  const pending = fetchStatus === "fetching"

  const finish = async () => {
    const res = await signIn.finalize({ navigate: navigateTo(safeRedirect(), router.replace) })
    if (res.error) return setLocal({ form: clerkMessage(res.error) ?? undefined })
    toast.success("Welcome back")
  }

  /** After the first factor: finish, or ask for the extra check Clerk wants. */
  const continueAfterFirstFactor = async () => {
    if (signIn.status === "complete") return finish()
    if (signIn.status === "needs_client_trust" || signIn.status === "needs_second_factor") {
      const factors = signIn.supportedSecondFactors ?? []
      if (signIn.status === "needs_second_factor" && factors.some((f) => f.strategy === "totp")) {
        setStep("totp")
        return
      }
      if (factors.some((f) => f.strategy === "email_code")) {
        const res = await signIn.mfa.sendEmailCode()
        if (res.error) return setLocal({ form: clerkMessage(res.error) ?? undefined })
        setStep("email-code")
        return
      }
      if (factors.some((f) => f.strategy === "backup_code")) {
        setStep("backup-code")
        return
      }
    }
    setLocal({ form: "This account needs a sign-in method BugSense doesn't support yet. Contact your workspace admin." })
  }

  const submitCredentials = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: typeof local = {}
    if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address."
    if (!password) next.password = "Enter your password."
    setLocal(next)
    if (next.email || next.password) return
    const res = await signIn.password({ emailAddress: email.trim(), password })
    if (res.error) {
      if (!isFieldError(res.error, ["identifier", "password"])) setLocal({ form: clerkMessage(res.error) ?? undefined })
      return
    }
    await continueAfterFirstFactor()
  }

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (code.length < 6 && step !== "backup-code") return setLocal({ code: "Enter the 6-digit code." })
    if (!code) return setLocal({ code: "Enter a backup code." })
    setLocal({})
    const res =
      step === "totp"
        ? await signIn.mfa.verifyTOTP({ code })
        : step === "backup-code"
          ? await signIn.mfa.verifyBackupCode({ code })
          : await signIn.mfa.verifyEmailCode({ code })
    if (res.error) {
      if (!isFieldError(res.error, ["code"])) setLocal({ form: clerkMessage(res.error) ?? undefined })
      return
    }
    if (signIn.status === "complete") await finish()
    else setLocal({ form: "We couldn't finish signing you in. Start over and try again." })
  }

  const startOver = async () => {
    await signIn.reset()
    setCode("")
    setLocal({})
    setStep("credentials")
  }

  const fieldError = (name: "identifier" | "password" | "code", localKey: keyof typeof local) =>
    local[localKey] ?? (errors.fields[name] ? clerkMessage(errors.fields[name]) : null)

  if (step !== "credentials") {
    const titles: Record<Exclude<Step, "credentials">, { title: string; description: React.ReactNode; label: string }> = {
      "email-code": {
        title: "Check your email",
        description: <>We sent a 6-digit code to <span className="font-medium text-foreground">{email}</span> to confirm it&apos;s you on this device.</>,
        label: "Verification code",
      },
      totp: { title: "Two-step verification", description: "Enter the 6-digit code from your authenticator app.", label: "Authenticator code" },
      "backup-code": { title: "Use a backup code", description: "Enter one of the backup codes you saved when you set up two-step verification.", label: "Backup code" },
    }
    const t = titles[step]
    return (
      <AuthStep stepKey={step}>
        <AuthHeader title={t.title} description={t.description} />
        <form onSubmit={submitCode} className="flex flex-col gap-5" noValidate>
          <FormError message={local.form} />
          {step === "backup-code" ? (
            <AuthField id="code" label={t.label} value={code} onChange={(e) => setCode(e.target.value.trim())} autoFocus autoComplete="one-time-code" error={fieldError("code", "code")} />
          ) : (
            <CodeField id="code" label={t.label} value={code} onChange={setCode} autoFocus error={fieldError("code", "code")} />
          )}
          <SubmitButton pending={pending} pendingLabel="Verifying…">Verify and sign in</SubmitButton>
        </form>
        {step === "email-code" && (
          <ResendCode
            onResend={async () => {
              const res = await signIn.mfa.sendEmailCode()
              if (res.error) {
                toast.error(clerkMessage(res.error) ?? "Couldn't send a new code")
                return false
              }
              toast.success("New code sent")
              return true
            }}
          />
        )}
        {step === "totp" && signIn.supportedSecondFactors?.some((f) => f.strategy === "backup_code") && (
          <Button variant="ghost" onClick={() => { setCode(""); setStep("backup-code") }}>Use a backup code instead</Button>
        )}
        <Button variant="ghost" onClick={startOver}><ArrowLeft /> Use a different account</Button>
      </AuthStep>
    )
  }

  return (
    <AuthStep stepKey="credentials">
      <AuthHeader title="Sign in to BugSense" description="Welcome back. Enter your work email and password." />
      <SocialButtons mode="sign-in" onError={(m) => setLocal({ form: m })} />
      <form onSubmit={submitCredentials} className="flex flex-col gap-5" noValidate>
        <FormError message={local.form} />
        <AuthField
          id="email"
          label="Work email"
          type="email"
          autoComplete="email"
          autoFocus
          placeholder="you@company.com"
          value={email}
          onChange={(e) => { setEmail(e.target.value); setLocal((l) => ({ ...l, email: undefined, form: undefined })) }}
          error={fieldError("identifier", "email")}
        />
        <PasswordField
          id="password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => { setPassword(e.target.value); setLocal((l) => ({ ...l, password: undefined, form: undefined })) }}
          error={fieldError("password", "password")}
          labelAside={<Link href="/forgot-password" className="text-caption font-medium text-primary underline-offset-4 hover:underline">Forgot password?</Link>}
        />
        <SubmitButton pending={pending} pendingLabel="Signing in…">Sign in</SubmitButton>
      </form>
      <AuthFooterLink href="/sign-up" label="Create one">New to BugSense?</AuthFooterLink>
    </AuthStep>
  )
}
