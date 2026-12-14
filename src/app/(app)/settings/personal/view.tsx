"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import { Monitor, Moon, Sun, Laptop, Smartphone, KeyRound, ShieldCheck, LogOut } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { PageHeader, Field, UserAvatar } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { SaveBar } from "@/components/patterns/save-bar"
import { currentUser } from "@/mocks/data"

const swatches = ["#8B7CFF", "#38BDF8", "#32C98A", "#F5B94C", "#F06475", "#A78BFA", "#22D3EE", "#FB923C"]

export function PersonalSettingsView() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), []) // eslint-disable-line react-hooks/set-state-in-effect
  const initial = { name: currentUser.name, title: currentUser.title, email: currentUser.email, color: currentUser.color, dateFormat: "MMM d, yyyy", density: "comfortable", shortcuts: true, reduceMotion: false, weeklyDigest: true }
  const [form, setForm] = React.useState(initial)
  const [saved, setSaved] = React.useState(initial)
  const [saving, setSaving] = React.useState(false)
  const [pwOpen, setPwOpen] = React.useState(false)
  const [twoFactor, setTwoFactor] = React.useState(true)
  const [sessions, setSessions] = React.useState([
    { id: "s1", device: "Edge on Windows", where: "Lahore, PK", when: "Active now", current: true, icon: Laptop },
    { id: "s2", device: "Safari on iPhone", where: "Lahore, PK", when: "2 hours ago", current: false, icon: Smartphone },
    { id: "s3", device: "Chrome on macOS", where: "London, UK", when: "5 days ago", current: false, icon: Monitor },
  ])
  const [confirm, confirmDialog] = useConfirm()
  const set = <K extends keyof typeof initial>(k: K, v: (typeof initial)[K]) => setForm((f) => ({ ...f, [k]: v }))
  const dirty = JSON.stringify(form) !== JSON.stringify(saved)
  const nameError = form.name.trim().length < 2 ? "Enter your name." : undefined
  const initials = form.name.split(" ").filter(Boolean).map((x) => x[0]).join("").slice(0, 2).toUpperCase()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Personal settings" description="Your profile, preferences and sign-in security." className="pb-0" />
      <Tabs defaultValue="profile">
        <TabsList variant="line" className="mb-5">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="max-w-3xl">
          <Card>
            <CardHeader><CardTitle>Profile</CardTitle><CardDescription>Shown to people in your workspace</CardDescription></CardHeader>
            <CardContent className="grid gap-5">
              <div className="flex items-center gap-4">
                <UserAvatar user={{ name: form.name, initials, color: form.color }} size="lg" />
                <div className="flex flex-col gap-2">
                  <span className="text-caption text-muted-foreground">Avatar color</span>
                  <div className="flex gap-1.5" role="radiogroup" aria-label="Avatar color">
                    {swatches.map((c) => (
                      <button key={c} role="radio" aria-checked={form.color === c} aria-label={c} onClick={() => set("color", c)} className={cn("size-6 rounded-full outline-none ring-offset-2 ring-offset-card transition-shadow focus-visible:ring-2 focus-visible:ring-ring", form.color === c && "ring-2 ring-foreground")} style={{ background: c }} />
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" htmlFor="me-name" required error={nameError}><Input id="me-name" value={form.name} aria-invalid={!!nameError} onChange={(e) => set("name", e.target.value)} /></Field>
                <Field label="Job title" htmlFor="me-title" optional><Input id="me-title" value={form.title} onChange={(e) => set("title", e.target.value)} /></Field>
              </div>
              <Field label="Email" htmlFor="me-email" hint="Changing your email sends a confirmation link to the new address.">
                <Input id="me-email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
              </Field>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="preferences" className="flex max-w-3xl flex-col gap-4">
          <Card>
            <CardHeader><CardTitle>Appearance</CardTitle><CardDescription>Applies on this device right away</CardDescription></CardHeader>
            <CardContent className="grid gap-5">
              <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-label="Theme">
                {[{ v: "dark", l: "Dark", i: Moon }, { v: "light", l: "Light", i: Sun }, { v: "system", l: "System", i: Monitor }].map((t) => {
                  const on = mounted && theme === t.v
                  return (
                    <button key={t.v} role="radio" aria-checked={on} onClick={() => { setTheme(t.v); toast.success(`${t.l} theme`) }} className={cn("flex flex-col gap-2 rounded-xl border p-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", on ? "border-primary/60 bg-primary/8" : "border-border hover:border-border-strong")}>
                      <span className={cn("flex h-16 flex-col gap-1 overflow-hidden rounded-lg border border-border p-2", t.v === "light" ? "bg-[#f7f8fb]" : t.v === "dark" ? "bg-[#0B0D12]" : "bg-gradient-to-r from-[#0B0D12] from-50% to-[#f7f8fb] to-50%")}>
                        <span className="h-1.5 w-10 rounded-full bg-[#8B7CFF]" />
                        <span className="h-1.5 w-16 rounded-full bg-[#939BAD]/50" />
                        <span className="h-1.5 w-12 rounded-full bg-[#939BAD]/30" />
                      </span>
                      <span className="flex items-center gap-1.5 px-1 text-body-sm font-medium"><t.i className="size-3.5" /> {t.l}</span>
                    </button>
                  )
                })}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Table density" htmlFor="me-density">
                  <Select value={form.density} onValueChange={(v) => set("density", v)}>
                    <SelectTrigger id="me-density" className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="comfortable">Comfortable</SelectItem><SelectItem value="compact">Compact</SelectItem></SelectContent>
                  </Select>
                </Field>
                <Field label="Date format" htmlFor="me-date">
                  <Select value={form.dateFormat} onValueChange={(v) => set("dateFormat", v)}>
                    <SelectTrigger id="me-date" className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>{[["MMM d, yyyy", "Dec 14, 2026"], ["d MMM yyyy", "14 Dec 2026"], ["yyyy-MM-dd", "2026-12-14"]].map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Behaviour</CardTitle></CardHeader>
            <CardContent className="grid gap-3">
              {([
                ["shortcuts", "Keyboard shortcuts", "Single-key shortcuts like G then D, C and /."],
                ["reduceMotion", "Reduce motion", "Turn off most animations in the app."],
                ["weeklyDigest", "Weekly quality digest", "A Monday email with your projects' quality trends."],
              ] as const).map(([k, l, d]) => (
                <label key={k} className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
                  <span className="flex flex-col gap-0.5"><span className="text-body-sm font-medium">{l}</span><span className="text-caption text-muted-foreground">{d}</span></span>
                  <Switch checked={form[k]} onCheckedChange={(v) => set(k, v)} />
                </label>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="flex max-w-3xl flex-col gap-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="size-4" /> Password and 2FA</CardTitle></CardHeader>
            <CardContent className="grid gap-3">
              <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
                <div><div className="text-body-sm font-medium">Password</div><div className="text-caption text-muted-foreground">Last changed 3 months ago</div></div>
                <Button size="sm" variant="outline" onClick={() => setPwOpen(true)}>Change password</Button>
              </div>
              <label className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
                <span><span className="flex items-center gap-2 text-body-sm font-medium">Two-factor authentication {twoFactor && <Badge variant="success">On</Badge>}</span><span className="text-caption text-muted-foreground">Authenticator app</span></span>
                <Switch
                  checked={twoFactor}
                  onCheckedChange={(v) => v ? (setTwoFactor(true), toast.success("Two-factor authentication turned on")) : confirm({ title: "Turn off two-factor authentication?", description: "Your workspace requires 2FA, so you'll be asked to set it up again at next sign-in.", destructive: true, confirmLabel: "Turn off", onConfirm: () => { setTwoFactor(false); toast("Two-factor authentication turned off") } })}
                />
              </label>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" /> Active sessions</CardTitle>
              <CardAction><Button size="sm" variant="ghost" disabled={sessions.length < 2} onClick={() => confirm({ title: "Sign out of all other sessions?", description: `${sessions.length - 1} other device${sessions.length > 2 ? "s" : ""} will be signed out.`, confirmLabel: "Sign out others", onConfirm: () => { setSessions((s) => s.filter((x) => x.current)); toast.success("Other sessions signed out") } })}>Sign out others</Button></CardAction>
            </CardHeader>
            <CardContent className="flex flex-col divide-y divide-border">
              {sessions.map((s) => (
                <div key={s.id} className="flex items-center gap-3 py-2.5">
                  <span className="grid size-8 place-items-center rounded-lg bg-elevated text-muted-foreground"><s.icon className="size-4" /></span>
                  <div className="flex-1"><div className="flex items-center gap-2 text-body-sm font-medium">{s.device}{s.current && <Badge variant="success">This device</Badge>}</div><div className="text-caption text-muted-foreground">{s.where} · {s.when}</div></div>
                  {!s.current && <Button size="sm" variant="ghost" onClick={() => { setSessions((x) => x.filter((y) => y.id !== s.id)); toast.success(`Signed out of ${s.device}`) }}><LogOut /> Sign out</Button>}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <PasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
      <SaveBar dirty={dirty} saving={saving} onReset={() => setForm(saved)} onSave={() => { if (nameError) return toast.error("Enter your name first"); setSaving(true); setTimeout(() => { setSaving(false); setSaved(form); toast.success("Profile saved", { description: form.email !== saved.email ? `Confirm the change from ${form.email}.` : undefined }) }, 600) }} />
      {confirmDialog}
    </div>
  )
}

function PasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [cur, setCur] = React.useState("")
  const [next, setNext] = React.useState("")
  const [again, setAgain] = React.useState("")
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const strength = [next.length >= 12, /[A-Z]/.test(next) && /[a-z]/.test(next), /\d/.test(next), /[^A-Za-z0-9]/.test(next)].filter(Boolean).length
  const reset = () => { setCur(""); setNext(""); setAgain(""); setErrors({}) }
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v) }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Change password</DialogTitle><DialogDescription>Other sessions stay signed in unless you sign them out.</DialogDescription></DialogHeader>
        <div className="grid gap-4">
          <Field label="Current password" htmlFor="pw-cur" error={errors.cur}><Input id="pw-cur" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
          <Field label="New password" htmlFor="pw-new" error={errors.next} hint="At least 12 characters with mixed case, a number and a symbol.">
            <Input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <div className="-mt-2 flex gap-1" aria-label={`Strength ${strength} of 4`}>
            {[0, 1, 2, 3].map((i) => <span key={i} className={cn("h-1 flex-1 rounded-full", i < strength ? (strength < 2 ? "bg-danger" : strength < 4 ? "bg-warning" : "bg-success") : "bg-muted")} />)}
          </div>
          <Field label="Confirm new password" htmlFor="pw-again" error={errors.again}><Input id="pw-again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={() => {
              const e: Record<string, string> = {}
              if (!cur) e.cur = "Enter your current password."
              if (strength < 3) e.next = "Choose a stronger password."
              if (next !== again) e.again = "Passwords don't match."
              setErrors(e)
              if (Object.keys(e).length) return
              reset()
              onOpenChange(false)
              toast.success("Password updated")
            }}
          >
            Update password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
