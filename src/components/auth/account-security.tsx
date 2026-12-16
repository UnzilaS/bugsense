"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useSession, useUser } from "@clerk/nextjs"
import type { SessionWithActivitiesResource } from "@clerk/nextjs/types"
import { toast } from "sonner"
import { KeyRound, Laptop, Loader2, LogOut, Smartphone } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Field } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { timeAgo } from "@/lib/format"
import { syncMyProfileAction } from "@/modules/account/actions"
import { PASSWORD_MIN_LENGTH, PasswordField, PasswordStrength, clerkMessage } from "./auth-ui"

/** Edit first and last name in Clerk, then mirror them into BugSense. */
export function ProfileNameForm() {
  const router = useRouter()
  const { user, isLoaded } = useUser()
  const [first, setFirst] = React.useState<string | null>(null)
  const [last, setLast] = React.useState<string | null>(null)
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  if (!isLoaded || !user) return <Loader2 className="size-4 animate-spin text-muted-foreground" />
  const firstName = first ?? user.firstName ?? ""
  const lastName = last ?? user.lastName ?? ""
  const dirty = firstName !== (user.firstName ?? "") || lastName !== (user.lastName ?? "")
  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        if (!firstName.trim()) return setError("Enter your first name.")
        setPending(true)
        try {
          await user.update({ firstName: firstName.trim(), lastName: lastName.trim() })
          await syncMyProfileAction()
          toast.success("Profile updated")
          setFirst(null)
          setLast(null)
          router.refresh()
        } catch (err) {
          setError(clerkMessage(err))
        } finally {
          setPending(false)
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" htmlFor="me-first" required error={error ?? undefined}>
          <Input id="me-first" value={firstName} autoComplete="given-name" aria-invalid={!!error} onChange={(e) => { setFirst(e.target.value); setError(null) }} />
        </Field>
        <Field label="Last name" htmlFor="me-last">
          <Input id="me-last" value={lastName} autoComplete="family-name" onChange={(e) => setLast(e.target.value)} />
        </Field>
      </div>
      <Field label="Email" htmlFor="me-email" hint="Your sign-in email. Contact your admin to change it.">
        <Input id="me-email" type="email" value={user.primaryEmailAddress?.emailAddress ?? ""} readOnly />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" disabled={!dirty || pending}>{pending && <Loader2 className="animate-spin" />} Save profile</Button>
      </div>
    </form>
  )
}

export function AccountSecurity() {
  return (
    <>
      <ChangePasswordCard />
      <SessionsCard />
    </>
  )
}

function ChangePasswordCard() {
  const { user } = useUser()
  const [current, setCurrent] = React.useState("")
  const [next, setNext] = React.useState("")
  const [confirm, setConfirm] = React.useState("")
  const [signOutOthers, setSignOutOthers] = React.useState(true)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [pending, setPending] = React.useState(false)
  if (!user) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><KeyRound className="size-4" /> Password</CardTitle>
        <CardDescription>{user.passwordEnabled ? "Change the password you use to sign in." : "You sign in with Google. Set a password to sign in with email too."}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault()
            const errs: Record<string, string> = {}
            if (user.passwordEnabled && !current) errs.current = "Enter your current password."
            if (next.length < PASSWORD_MIN_LENGTH) errs.next = `Use at least ${PASSWORD_MIN_LENGTH} characters.`
            if (confirm !== next) errs.confirm = "The passwords don't match."
            setErrors(errs)
            if (Object.keys(errs).length) return
            setPending(true)
            try {
              await user.updatePassword({ currentPassword: user.passwordEnabled ? current : undefined, newPassword: next, signOutOfOtherSessions: signOutOthers })
              toast.success("Password changed", { description: signOutOthers ? "Your other devices were signed out." : undefined })
              setCurrent("")
              setNext("")
              setConfirm("")
            } catch (err) {
              setErrors({ form: clerkMessage(err) ?? "Couldn't change your password." })
            } finally {
              setPending(false)
            }
          }}
        >
          {errors.form && <p role="alert" className="text-body-sm text-danger-foreground">{errors.form}</p>}
          {user.passwordEnabled && (
            <PasswordField id="pw-current" label="Current password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={errors.current} />
          )}
          <div className="grid gap-2.5">
            <PasswordField id="pw-new" label="New password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.next} />
            {next && <PasswordStrength password={next} />}
          </div>
          <PasswordField id="pw-confirm" label="Confirm new password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
          <div className="flex items-center gap-2.5">
            <Checkbox id="pw-signout" checked={signOutOthers} onCheckedChange={(v) => setSignOutOthers(v === true)} />
            <Label htmlFor="pw-signout" className="text-body-sm font-normal">Sign out of all other devices</Label>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} {user.passwordEnabled ? "Change password" : "Set password"}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

function SessionsCard() {
  const { user } = useUser()
  const { session: current } = useSession()
  const [sessions, setSessions] = React.useState<SessionWithActivitiesResource[] | null>(null)
  const [busy, setBusy] = React.useState<string | null>(null)
  const [confirm, confirmDialog] = useConfirm()

  const load = React.useCallback(async () => {
    if (!user) return
    try {
      const list = await user.getSessions()
      setSessions(list.filter((s) => s.status === "active").sort((a, b) => (a.id === current?.id ? -1 : b.id === current?.id ? 1 : +b.lastActiveAt - +a.lastActiveAt)))
    } catch {
      toast.error("Couldn't load your sessions")
      setSessions([])
    }
  }, [user, current?.id])

  React.useEffect(() => {
    // Fetching from Clerk is an external system; the state is set after the await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  const others = sessions?.filter((s) => s.id !== current?.id) ?? []
  const revoke = async (s: SessionWithActivitiesResource) => {
    setBusy(s.id)
    try {
      await s.revoke()
      toast.success("Device signed out")
      await load()
    } catch (err) {
      toast.error(clerkMessage(err) ?? "Couldn't sign that device out")
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <CardTitle className="flex items-center gap-2"><Laptop className="size-4" /> Active sessions</CardTitle>
          <CardDescription>Devices signed in to your account. Sign out any you don&apos;t recognise.</CardDescription>
        </div>
        {others.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              confirm({
                title: "Sign out of all other devices?",
                description: `${others.length} other session${others.length > 1 ? "s" : ""} will end right away. This device stays signed in.`,
                destructive: true,
                confirmLabel: "Sign out others",
                onConfirm: async () => {
                  await Promise.all(others.map((s) => s.revoke().catch(() => null)))
                  toast.success("Other devices signed out")
                  await load()
                },
              })
            }
          >
            <LogOut /> Sign out others
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col divide-y divide-border">
        {sessions === null && <p className="flex items-center gap-2 py-2 text-body-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading sessions…</p>}
        {sessions?.map((s) => {
          const a = s.latestActivity
          const Icon = a?.isMobile ? Smartphone : Laptop
          const where = [a?.city, a?.country].filter(Boolean).join(", ")
          return (
            <div key={s.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span className="grid size-9 place-items-center rounded-lg border border-border bg-elevated text-muted-foreground"><Icon className="size-4" /></span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-2 text-body-sm font-medium text-foreground">
                  {[a?.browserName, a?.deviceType].filter(Boolean).join(" on ") || "Unknown device"}
                  {s.id === current?.id && <Badge variant="success">This device</Badge>}
                </span>
                <span className="truncate text-caption text-muted-foreground">
                  {[where, a?.ipAddress, `Active ${timeAgo(s.lastActiveAt.toISOString())}`].filter(Boolean).join(" · ")}
                </span>
              </div>
              {s.id !== current?.id && (
                <Button size="sm" variant="ghost" disabled={busy === s.id} onClick={() => void revoke(s)}>
                  {busy === s.id ? <Loader2 className="animate-spin" /> : <LogOut />} Sign out
                </Button>
              )}
            </div>
          )
        })}
      </CardContent>
      {confirmDialog}
    </Card>
  )
}

