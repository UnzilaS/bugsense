"use client"

import * as React from "react"
import { toast } from "sonner"
import { Upload, Plus, Trash2, GripVertical, ShieldCheck, Building2, ListPlus, AlertTriangle, ArrowRightLeft } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageHeader, Field } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { SaveBar } from "@/components/patterns/save-bar"
import { LogoMark } from "@/components/brand/logo"
import { users } from "@/mocks/data"

const initial = {
  name: "Acme Payments",
  slug: "acme-payments",
  description: "Quality workspace for Acme's payments, mobile and partner API teams.",
  timezone: "Europe/London",
  weekStart: "monday",
  caseKey: "{PROJECT}-TC-{N}",
  requireReview: true,
  aiEnabled: true,
  aiTraining: false,
  sso: false,
  twoFactor: true,
  sessionHours: "24",
  domains: "acme.dev",
}

type CustomField = { id: string; name: string; type: string; entity: string; required: boolean }

export function WorkspaceSettingsView() {
  const [form, setForm] = React.useState(initial)
  const [saved, setSaved] = React.useState(initial)
  const [saving, setSaving] = React.useState(false)
  const [logo, setLogo] = React.useState<string | null>(null)
  const [fields, setFields] = React.useState<CustomField[]>([
    { id: "f1", name: "Browser", type: "Select", entity: "Defect", required: false },
    { id: "f2", name: "Customer impact", type: "Select", entity: "Defect", required: true },
    { id: "f3", name: "Jira epic", type: "Text", entity: "Requirement", required: false },
  ])
  const [newField, setNewField] = React.useState("")
  const [confirm, confirmDialog] = useConfirm()
  const fileRef = React.useRef<HTMLInputElement>(null)
  const dirty = JSON.stringify(form) !== JSON.stringify(saved)
  const set = <K extends keyof typeof initial>(k: K, v: (typeof initial)[K]) => setForm((f) => ({ ...f, [k]: v }))
  const slugError = /^[a-z0-9-]{3,40}$/.test(form.slug) ? undefined : "Use 3 to 40 lowercase letters, numbers or dashes."

  const save = () => {
    if (slugError || form.name.trim().length < 2) {
      toast.error("Fix the highlighted fields first")
      return
    }
    setSaving(true)
    setTimeout(() => { setSaving(false); setSaved(form); toast.success("Workspace settings saved") }, 700)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Workspace settings" description="Settings here apply to everyone in Acme Payments." className="pb-0" />
      <Tabs defaultValue="general">
        <TabsList variant="line" className="mb-5">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="testing">Testing</TabsTrigger>
          <TabsTrigger value="fields">Custom fields</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="danger">Danger zone</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="flex max-w-3xl flex-col gap-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="size-4" /> Workspace</CardTitle></CardHeader>
            <CardContent className="grid gap-5">
              <div className="flex items-center gap-4">
                <span className="grid size-14 place-items-center overflow-hidden rounded-xl border border-border bg-elevated">
                  {logo ? (
                    // A local blob: preview of the picked file; next/image can't optimize it.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo} alt="Workspace logo" className="size-full object-cover" />
                  ) : (
                    <LogoMark className="size-8" />
                  )}
                </span>
                <div className="flex flex-col gap-1.5">
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}><Upload /> Upload logo</Button>
                    {logo && <Button size="sm" variant="ghost" onClick={() => setLogo(null)}>Remove</Button>}
                  </div>
                  <span className="text-caption text-muted-foreground">PNG or SVG, at least 128 × 128 px, under 1 MB.</span>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/svg+xml,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    if (f.size > 1024 * 1024) return toast.error("That file is over 1 MB")
                    setLogo(URL.createObjectURL(f))
                    toast.success("Logo updated")
                  }}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name" htmlFor="ws-name" required error={form.name.trim().length < 2 ? "Enter a workspace name." : undefined}>
                  <Input id="ws-name" value={form.name} onChange={(e) => set("name", e.target.value)} />
                </Field>
                <Field label="URL" htmlFor="ws-slug" error={slugError} hint={`app.bugsense.io/${form.slug}`}>
                  <Input id="ws-slug" value={form.slug} aria-invalid={!!slugError} onChange={(e) => set("slug", e.target.value.toLowerCase())} className="font-mono" />
                </Field>
              </div>
              <Field label="Description" htmlFor="ws-desc" optional>
                <Textarea id="ws-desc" value={form.description} onChange={(e) => set("description", e.target.value)} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Time zone" htmlFor="ws-tz">
                  <Select value={form.timezone} onValueChange={(v) => set("timezone", v)}>
                    <SelectTrigger id="ws-tz" className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>{["UTC", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles", "Asia/Karachi", "Asia/Singapore"].map((t) => <SelectItem key={t} value={t}>{t.replace("_", " ")}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
                <Field label="Week starts on" htmlFor="ws-week">
                  <Select value={form.weekStart} onValueChange={(v) => set("weekStart", v)}>
                    <SelectTrigger id="ws-week" className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="monday">Monday</SelectItem><SelectItem value="sunday">Sunday</SelectItem></SelectContent>
                  </Select>
                </Field>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="testing" className="flex max-w-3xl flex-col gap-4">
          <Card>
            <CardHeader><CardTitle>Test management</CardTitle><CardDescription>Defaults for new projects</CardDescription></CardHeader>
            <CardContent className="grid gap-4">
              <Field label="Test case key format" htmlFor="ws-key" hint={`Preview: ${form.caseKey.replace("{PROJECT}", "PAY").replace("{N}", "214")}`}>
                <Input id="ws-key" value={form.caseKey} onChange={(e) => set("caseKey", e.target.value)} className="font-mono" />
              </Field>
              {([
                ["requireReview", "Require peer review before a case is Ready", "Cases stay in Draft until another tester approves them."],
                ["aiEnabled", "AI generation", "Let members generate cases, edge cases and reviews."],
                ["aiTraining", "Allow AI to learn from accepted cases", "Improves suggestions for this workspace only. Never shared."],
              ] as const).map(([k, l, d]) => (
                <label key={k} className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
                  <span className="flex flex-col gap-0.5"><span className="text-body-sm font-medium">{l}</span><span className="text-caption text-muted-foreground">{d}</span></span>
                  <Switch checked={form[k]} onCheckedChange={(v) => set(k, v)} />
                </label>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fields" className="flex max-w-3xl flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ListPlus className="size-4" /> Custom fields</CardTitle>
              <CardDescription>Extra fields shown on defects, test cases and requirements.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {fields.map((f) => (
                <div key={f.id} className="flex items-center gap-3 rounded-lg border border-border p-2.5">
                  <GripVertical className="size-4 text-subtle-foreground" aria-hidden />
                  <span className="flex-1 text-body-sm font-medium">{f.name}</span>
                  <Badge variant="neutral">{f.type}</Badge>
                  <Badge variant="outline">{f.entity}</Badge>
                  <label className="flex items-center gap-1.5 text-caption text-muted-foreground">Required <Switch size="sm" checked={f.required} onCheckedChange={(v) => setFields((x) => x.map((y) => (y.id === f.id ? { ...y, required: v } : y)))} /></label>
                  <Button size="icon-sm" variant="ghost" aria-label={`Delete ${f.name}`} onClick={() => confirm({ title: `Delete “${f.name}”?`, description: "Values already entered in this field are deleted too.", destructive: true, confirmLabel: "Delete field", onConfirm: () => { setFields((x) => x.filter((y) => y.id !== f.id)); toast.success("Field deleted") } })}><Trash2 /></Button>
                </div>
              ))}
              <form className="mt-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!newField.trim()) return; setFields((x) => [...x, { id: `f${Date.now()}`, name: newField.trim(), type: "Text", entity: "Defect", required: false }]); setNewField(""); toast.success("Field added") }}>
                <Input value={newField} onChange={(e) => setNewField(e.target.value)} placeholder="New field name, e.g. Device model" aria-label="New field name" />
                <Button type="submit" variant="outline" disabled={!newField.trim()}><Plus /> Add field</Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="flex max-w-3xl flex-col gap-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" /> Authentication</CardTitle><CardAction><Badge variant="default">Business</Badge></CardAction></CardHeader>
            <CardContent className="grid gap-4">
              <label className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
                <span className="flex flex-col gap-0.5"><span className="text-body-sm font-medium">SAML single sign-on</span><span className="text-caption text-muted-foreground">Members sign in through your identity provider.</span></span>
                <Switch checked={form.sso} onCheckedChange={(v) => set("sso", v)} />
              </label>
              <label className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
                <span className="flex flex-col gap-0.5"><span className="text-body-sm font-medium">Require two-factor authentication</span><span className="text-caption text-muted-foreground">Members without 2FA are asked to set it up at next sign-in.</span></span>
                <Switch checked={form.twoFactor} onCheckedChange={(v) => set("twoFactor", v)} />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Session length" htmlFor="ws-session">
                  <Select value={form.sessionHours} onValueChange={(v) => set("sessionHours", v)}>
                    <SelectTrigger id="ws-session" className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>{[["8", "8 hours"], ["24", "24 hours"], ["168", "7 days"], ["720", "30 days"]].map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
                <Field label="Allowed email domains" htmlFor="ws-domains" hint="Comma separated. Others can't be invited.">
                  <Input id="ws-domains" value={form.domains} onChange={(e) => set("domains", e.target.value)} className="font-mono" />
                </Field>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="danger" className="flex max-w-3xl flex-col gap-4">
          <Card className="border-danger/30">
            <CardHeader><CardTitle className="flex items-center gap-2 text-danger-foreground"><AlertTriangle className="size-4" /> Danger zone</CardTitle><CardDescription>These actions affect everyone in the workspace.</CardDescription></CardHeader>
            <CardContent className="flex flex-col divide-y divide-border">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
                <div><div className="text-body-sm font-medium">Transfer ownership</div><div className="text-caption text-muted-foreground">Make another admin the owner. You become an admin.</div></div>
                <Button size="sm" variant="outline" onClick={() => confirm({ title: "Transfer ownership to Elena Novak?", description: "Elena becomes the owner and controls billing. You keep admin access.", confirmLabel: "Transfer", onConfirm: () => toast.success("Ownership transfer requested", { description: `Elena (${users[6].email}) must accept within 48 hours.` }) })}><ArrowRightLeft /> Transfer</Button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                <div><div className="text-body-sm font-medium">Delete workspace</div><div className="text-caption text-muted-foreground">Permanently deletes all projects, cases, runs and defects.</div></div>
                <Button size="sm" variant="destructive" onClick={() => confirm({ title: "Delete Acme Payments?", description: "Everything in this workspace is permanently deleted after 14 days. This cannot be undone after that.", destructive: true, typeToConfirm: saved.slug, confirmLabel: "Delete workspace", onConfirm: () => toast.success("Workspace scheduled for deletion", { description: "You can cancel from the owner email within 14 days." }) })}><Trash2 /> Delete workspace</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setForm(saved)} />
      {confirmDialog}
    </div>
  )
}
