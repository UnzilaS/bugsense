"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useSignUp } from "@clerk/nextjs"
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
  PASSWORD_MIN_LENGTH,
  PasswordField,
  PasswordStrength,
  ResendCode,
  SubmitButton,
  clerkMessage,
  isFieldError,
} from "@/components/auth/auth-ui"
import { SocialButtons } from "@/components/auth/social"
import { navigateTo, safeRedirect } from "@/components/auth/finalize"

export function SignUpView() {
  return (
    <ClerkRequired>
      <SignUpFlow />
    </ClerkRequired>
  )
}

type Errors = Partial<Record<"firstName" | "lastName" | "email" | "password" | "code" | "form", string>>

function SignUpFlow() {
  const router = useRouter()
  const { signUp, errors, fetchStatus } = useSignUp()
  const [step, setStep] = React.useState<"details" | "verify">("details")
  const [firstName, setFirstName] = React.useState("")
  const [lastName, setLastName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [code, setCode] = React.useState("")
  const [local, setLocal] = React.useState<Errors>({})
  const pending = fetchStatus === "fetching"

  const clear = (k: keyof Errors) => setLocal((l) => ({ ...l, [k]: undefined, form: undefined }))
  const fieldError = (name: "firstName" | "lastName" | "emailAddress" | "password" | "code", k: keyof Errors) =>
    local[k] ?? (errors.fields[name] ? clerkMessage(errors.fields[name]) : null)

  const submitDetails = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: Errors = {}
    if (!firstName.trim()) next.firstName = "Enter your first name."
    if (!lastName.trim()) next.lastName = "Enter your last name."
    if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address."
    if (password.length < PASSWORD_MIN_LENGTH) next.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`
    setLocal(next)
    if (Object.values(next).some(Boolean)) return

    const res = await signUp.password({
      emailAddress: email.trim(),
      password,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
    })
    if (res.error) {
      if (!isFieldError(res.error, ["emailAddress", "password", "firstName", "lastName"])) setLocal({ form: clerkMessage(res.error) ?? undefined })
      return
    }
    if (signUp.status === "complete") return finish()
    const sent = await signUp.verifications.sendEmailCode()
    if (sent.error) return setLocal({ form: clerkMessage(sent.error) ?? undefined })
    setStep("verify")
    toast.success("Check your inbox", { description: `We sent a 6-digit code to ${email.trim()}.` })
  }

  const finish = async () => {
    const res = await signUp.finalize({ navigate: navigateTo(safeRedirect("/onboarding"), router.replace) })
    if (res.error) return setLocal({ form: clerkMessage(res.error) ?? undefined })
    toast.success("Your account is ready", { description: "Let's set up your workspace." })
  }

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (code.length < 6) return setLocal({ code: "Enter the 6-digit code." })
    setLocal({})
    const res = await signUp.verifications.verifyEmailCode({ code })
    if (res.error) {
      if (!isFieldError(res.error, ["code"])) setLocal({ form: clerkMessage(res.error) ?? undefined })
      return
    }
    if (signUp.status === "complete") await finish()
    else setLocal({ form: "We couldn't finish creating your account. Go back and check your details." })
  }

  if (step === "verify") {
    return (
      <AuthStep stepKey="verify">
        <AuthHeader
          title="Verify your email"
          description={<>Enter the 6-digit code we sent to <span className="font-medium text-foreground">{email.trim()}</span>. It expires in 10 minutes.</>}
        />
        <form onSubmit={submitCode} className="flex flex-col gap-5" noValidate>
          <FormError message={local.form} />
          <CodeField id="code" label="Verification code" value={code} onChange={(v) => { setCode(v); clear("code") }} autoFocus error={fieldError("code", "code")} />
          <SubmitButton pending={pending} pendingLabel="Verifying…">Verify email</SubmitButton>
        </form>
        <ResendCode
          onResend={async () => {
            const res = await signUp.verifications.sendEmailCode()
            if (res.error) {
              toast.error(clerkMessage(res.error) ?? "Couldn't send a new code")
              return false
            }
            toast.success("New code sent")
            return true
          }}
        />
        <Button variant="ghost" onClick={() => { setCode(""); setLocal({}); setStep("details") }}><ArrowLeft /> Change email</Button>
      </AuthStep>
    )
  }

  return (
    <AuthStep stepKey="details">
      <AuthHeader title="Create your BugSense account" description="Start free. Set up your workspace in a couple of minutes." />
      <SocialButtons mode="sign-up" onError={(m) => setLocal({ form: m })} />
      <form onSubmit={submitDetails} className="flex flex-col gap-5" noValidate>
        <FormError message={local.form} />
        <div className="grid gap-4 sm:grid-cols-2">
          <AuthField id="firstName" label="First name" autoComplete="given-name" autoFocus value={firstName} onChange={(e) => { setFirstName(e.target.value); clear("firstName") }} error={fieldError("firstName", "firstName")} />
          <AuthField id="lastName" label="Last name" autoComplete="family-name" value={lastName} onChange={(e) => { setLastName(e.target.value); clear("lastName") }} error={fieldError("lastName", "lastName")} />
        </div>
        <AuthField id="email" label="Work email" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(e) => { setEmail(e.target.value); clear("email") }} error={fieldError("emailAddress", "email")} />
        <div className="flex flex-col gap-2.5">
          <PasswordField id="password" label="Password" autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); clear("password") }} error={fieldError("password", "password")} />
          <PasswordStrength password={password} />
        </div>
        {/* Clerk's bot protection renders here when it is turned on for the instance. */}
        <div id="clerk-captcha" />
        <SubmitButton pending={pending} pendingLabel="Creating account…">Create account</SubmitButton>
      </form>
      <AuthFooterLink href="/sign-in" label="Sign in">Already have an account?</AuthFooterLink>
    </AuthStep>
  )
}
