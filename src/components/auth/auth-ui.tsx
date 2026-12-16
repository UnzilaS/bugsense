"use client"

import * as React from "react"
import Link from "next/link"
import { motion } from "motion/react"
import { AlertCircle, Check, Eye, EyeOff, Loader2, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useClerkEnabled } from "@/components/providers"

/**
 * Building blocks for the BugSense sign-in, sign-up, verification and password reset screens.
 * Clerk does the authentication; these only render and validate.
 */

/** Mirrors the Clerk instance's password policy (Dashboard → User & authentication → Password). */
export const PASSWORD_MIN_LENGTH = 15
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function AuthHeader({ title, description }: { title: string; description?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-heading-2 text-foreground">{title}</h1>
      {description && <p className="text-body-sm text-muted-foreground">{description}</p>}
    </div>
  )
}

/** Fades and slides each step in, so multi-step flows feel continuous. */
export function AuthStep({ stepKey, children }: { stepKey: string; children: React.ReactNode }) {
  return (
    <motion.div
      key={stepKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
      className="flex flex-col gap-6"
    >
      {children}
    </motion.div>
  )
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/8 px-3 py-2.5 text-body-sm text-danger-foreground">
      <AlertCircle className="mt-0.5 size-4 shrink-0" />
      <span>{message}</span>
    </div>
  )
}

export function FormNotice({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-lg border border-info/30 bg-info/8 px-3 py-2.5 text-body-sm text-info-foreground">
      <Check className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </div>
  )
}

type TextFieldProps = Omit<React.ComponentProps<typeof Input>, "id"> & {
  id: string
  label: string
  error?: string | null
  hint?: React.ReactNode
  labelAside?: React.ReactNode
}

export function AuthField({ id, label, error, hint, labelAside, className, ...props }: TextFieldProps) {
  const describedBy = error || hint ? `${id}-desc` : undefined
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-body-sm font-medium text-foreground">{label}</Label>
        {labelAside}
      </div>
      <Input id={id} aria-invalid={!!error} aria-describedby={describedBy} className={cn("h-10 text-body", className)} {...props} />
      <FieldMessage id={describedBy} error={error} hint={hint} />
    </div>
  )
}

function FieldMessage({ id, error, hint }: { id?: string; error?: string | null; hint?: React.ReactNode }) {
  if (error) return <p id={id} role="alert" className="text-caption text-danger-foreground">{error}</p>
  if (hint) return <p id={id} className="text-caption text-muted-foreground">{hint}</p>
  return null
}

export function PasswordField({
  id,
  label,
  error,
  hint,
  labelAside,
  className,
  ...props
}: Omit<TextFieldProps, "type">) {
  const [visible, setVisible] = React.useState(false)
  const describedBy = error || hint ? `${id}-desc` : undefined
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-body-sm font-medium text-foreground">{label}</Label>
        {labelAside}
      </div>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={cn("h-10 pr-10 text-body", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          aria-controls={id}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      <FieldMessage id={describedBy} error={error} hint={hint} />
    </div>
  )
}

/** Length is what Clerk enforces; the rest only feeds the strength meter. */
export function passwordChecks(pw: string) {
  return [
    { label: `At least ${PASSWORD_MIN_LENGTH} characters`, ok: pw.length >= PASSWORD_MIN_LENGTH, required: true },
    { label: "Upper and lower case letters", ok: /[a-z]/.test(pw) && /[A-Z]/.test(pw), required: false },
    { label: "A number or symbol", ok: /[\d\W_]/.test(pw), required: false },
  ]
}

export function passwordScore(pw: string) {
  if (!pw) return 0
  let score = 0
  if (pw.length >= 10) score++
  if (pw.length >= PASSWORD_MIN_LENGTH) score++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++
  if (/[\d\W_]/.test(pw)) score++
  return Math.min(score, 4)
}

const strengthLabel = ["Too short", "Weak", "Fair", "Good", "Strong"]
const strengthColor = ["bg-border", "bg-danger", "bg-warning", "bg-info", "bg-success"]

export function PasswordStrength({ password }: { password: string }) {
  const score = passwordScore(password)
  const checks = passwordChecks(password)
  return (
    <div className="flex flex-col gap-2" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="grid flex-1 grid-cols-4 gap-1">
          {[1, 2, 3, 4].map((i) => (
            <span key={i} className={cn("h-1 rounded-full transition-colors", i <= score ? strengthColor[score] : "bg-border")} />
          ))}
        </div>
        <span className="w-16 text-right text-caption text-muted-foreground">{password ? strengthLabel[score] : ""}</span>
      </div>
      <ul className="grid gap-1">
        {checks.map((c) => (
          <li key={c.label} className={cn("flex items-center gap-1.5 text-caption", c.ok ? "text-success-foreground" : "text-muted-foreground")}>
            {c.ok ? <Check className="size-3.5" /> : c.required ? <X className="size-3.5" /> : <span className="grid size-3.5 place-items-center"><span className="size-1 rounded-full bg-current" /></span>}
            {c.label}
            {!c.required && <span className="text-subtle-foreground">(recommended)</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One-time code input: digits only, autofills from SMS/email on supporting devices. */
export function CodeField({ id, label, value, onChange, error, autoFocus }: { id: string; label: string; value: string; onChange: (v: string) => void; error?: string | null; autoFocus?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-body-sm font-medium text-foreground">{label}</Label>
      <Input
        id={id}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={6}
        autoFocus={autoFocus}
        value={value}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-desc` : undefined}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        placeholder="••••••"
        className="h-12 text-center font-mono text-heading-3 tracking-[0.6em] placeholder:tracking-[0.6em]"
      />
      <FieldMessage id={`${id}-desc`} error={error} />
    </div>
  )
}

export function SubmitButton({ pending, children, pendingLabel, className, ...props }: React.ComponentProps<typeof Button> & { pending?: boolean; pendingLabel?: string }) {
  return (
    <Button type="submit" size="lg" className={cn("w-full", className)} disabled={pending || props.disabled} aria-busy={pending} {...props}>
      {pending ? <><Loader2 className="animate-spin" /> {pendingLabel ?? "Please wait…"}</> : children}
    </Button>
  )
}

/** "Resend code" with a cooldown so people don't hammer the email provider. */
export function ResendCode({ onResend, seconds = 30 }: { onResend: () => Promise<boolean>; seconds?: number }) {
  const [left, setLeft] = React.useState(seconds)
  const [busy, setBusy] = React.useState(false)
  React.useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  return (
    <p className="text-center text-body-sm text-muted-foreground">
      Didn&apos;t get it?{" "}
      {left > 0 ? (
        <span className="tabular-nums">Resend in {left}s</span>
      ) : (
        <button
          type="button"
          disabled={busy}
          className="font-medium text-primary underline-offset-4 hover:underline disabled:opacity-60"
          onClick={async () => {
            setBusy(true)
            if (await onResend()) setLeft(seconds)
            setBusy(false)
          }}
        >
          {busy ? "Sending…" : "Resend code"}
        </button>
      )}
    </p>
  )
}

export function AuthFooterLink({ children, href, label }: { children: React.ReactNode; href: string; label: string }) {
  return (
    <p className="text-center text-body-sm text-muted-foreground">
      {children}{" "}
      <Link href={href} className="font-medium text-primary underline-offset-4 hover:underline">{label}</Link>
    </p>
  )
}

/** Shown on auth pages when the app runs without Clerk keys (development login). */
export function ClerkRequired({ children }: { children: React.ReactNode }) {
  const enabled = useClerkEnabled()
  if (enabled) return <>{children}</>
  return (
    <AuthStep stepKey="no-clerk">
      <AuthHeader title="Sign-in isn't configured" description="This copy of BugSense runs without Clerk keys, so it uses the development login." />
      <div className="rounded-lg border border-border bg-elevated p-4 text-body-sm text-muted-foreground">
        Link a Clerk app and pull its keys into <code className="font-mono text-foreground">.env.local</code>:
        <pre className="mt-2 overflow-x-auto rounded-md bg-background p-2 font-mono text-caption text-foreground">npx clerk@latest link{"\n"}npx clerk@latest env pull</pre>
        Then restart <code className="font-mono text-foreground">npm run dev</code>.
      </div>
      <Button asChild size="lg" variant="outline"><Link href="/dashboard">Continue with the development login</Link></Button>
    </AuthStep>
  )
}

/** True when Clerk tied the error to a form field (it then shows under that field via `errors.fields`). */
export function isFieldError(err: unknown, fields: string[]) {
  const e = err as { errors?: { meta?: { paramName?: string } }[] }
  const param = e?.errors?.[0]?.meta?.paramName
  if (!param) return false
  const camel = param.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
  return fields.includes(camel) || fields.includes(param)
}

/** First Clerk error message for a field or the whole form, in plain words. */
export function clerkMessage(err: unknown): string | null {
  if (!err) return null
  const e = err as { code?: string; longMessage?: string; message?: string; errors?: { code?: string; longMessage?: string; message?: string }[] }
  const first = e.errors?.[0] ?? e
  return friendly(first.code) ?? first.longMessage ?? first.message ?? "Something went wrong. Please try again."
}

const FRIENDLY: Record<string, string> = {
  form_password_incorrect: "That email and password don't match. Try again or reset your password.",
  form_identifier_not_found: "That email and password don't match. Try again or reset your password.",
  form_password_pwned: "This password has appeared in a data breach. Please choose a different one.",
  form_password_length_too_short: `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
  form_identifier_exists: "An account with this email already exists. Sign in instead.",
  form_code_incorrect: "That code isn't right. Check the latest email and try again.",
  verification_expired: "That code has expired. Request a new one.",
  too_many_requests: "Too many attempts. Wait a minute and try again.",
  user_locked: "Your account is locked after too many attempts. Try again later or reset your password.",
  session_exists: "You're already signed in.",
}

function friendly(code?: string) {
  return code ? FRIENDLY[code] ?? null : null
}
