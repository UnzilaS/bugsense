"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Plus, Trash2, GripVertical, ShieldCheck, Building2, ListPlus, AlertTriangle, Lock } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageHeader, Field } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { SaveBar } from "@/components/patterns/save-bar"
import { LogoMark } from "@/components/brand/logo"
import { formatDate } from "@/lib/format"
import { firstErrors } from "@/lib/action-client"
import { updateOrganizationAction } from "@/modules/organization/actions"
import type { Can } from "@/shared/types"

type CustomField = { id: string; name: string; type: string; entity: string; required: boolean }

/** Workspace preferences kept in Organization.settings (JSON). */
export type OrgSettings = {
  description?: string
  timezone?: string
  weekStart?: "monday" | "sunday"
  requireReview?: boolean
  aiEnabled?: boolean
  aiTraining?: boolean
  customFields?: CustomField[]
}

const defaults: Required<OrgSettings> = {
  description: "",
  timezone: "UTC",
  weekStart: "monday",
  requireReview: true,
  aiEnabled: true,
  aiTraining: false,
  customFields: [],
}

export function WorkspaceSettingsView({ org, can }: { org: { name: string; slug: string; createdAt: string; settings: OrgSettings }; can: Can }) {
  const router = useRouter()
  const editable = !!can["org:manage_settings"]
  const initial = React.useMemo(() => ({ name: org.name, slug: org.slug, ...defaults, ...org.settings }), [org])
  const [form, setForm] = React.useState(initial)
  const [saved, setSaved] = React.useState(initial)
  const [seen, setSeen] = React.useState(initial)
  if (seen !== initial) {
    setSeen(initial)
    setForm(initial)
    setSaved(initial)
  }
  const [saving, setSaving] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [newField, setNewField] = React.useState("")
  const [confirm, confirmDialog] = useConfirm()
  const dirty = JSON.stringify(form) !== JSON.stringify(saved)
  const set = <K extends keyof typeof initial>(k: K, v: (typeof initial)[K]) => setForm((f) => ({ ...f, [k]: v }))
  const slugError = errors.slug ?? (/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(form.slug) ? undefined : "Use lowercase letters, numbers and dashes.")
  const fields = form.customFields

  const save = async () => {
    if (slugError || form.name.trim().length < 2) {
      toast.error("Fix the highlighted fields first")
      return
    }
    setSaving(true)
    const { name, slug, ...settings } = form
    const res = await updateOrganizationAction({ name: name.trim(), slug, settings: { ...org.settings, ...settings } })
    setSaving(false)
    if (!res.ok) {
      setErrors(firstErrors(res.error.fieldErrors))
      toast.error("Couldn’t save workspace settings", { description: res.error.message })
      return
    }
    setErrors({})
    setSaved(form)
    toast.success("Workspace settings saved")
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Workspace settings" description={editable ? `Settings here apply to everyone in ${saved.name}.` : "Only workspace owners and admins can change these settings."} className="pb-0" />
      <Tabs defaultValue="general">
        <TabsList variant="line" className="mb-5">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="testing">Testing</TabsTrigger>
          <TabsTrigger value="fields">Custom fields</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          {can["org:delete"] && <TabsTrigger value="danger">Danger zone</TabsTrigger>}
        </TabsList>

        <fieldset disabled={!editable} className="contents">
          <TabsContent value="general" className="flex max-w-3xl flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Building2 className="size-4" /> Workspace</CardTitle>
                <CardDescription>Created {formatDate(org.createdAt, { month: "long", day: "numeric", year: "numeric" })}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-5">
                <div className="flex items-center gap-4">
                  <span className="grid size-14 place-items-center overflow-hidden rounded-xl border border-border bg-elevated">
                    <LogoMark className="size-8" />
                  </span>
                  <span className="text-caption text-muted-foreground">Custom logos arrive with file storage. Until then every workspace uses the BugSense mark.</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Name" htmlFor="ws-name" required error={errors.name ?? (form.name.trim().length < 2 ? "Enter a workspace name." : undefined)}>
                    <Input id="ws-name" value={form.name} onChange={(e) => set("name", e.target.value)} />
                  </Field>
                  <Field label="URL" htmlFor="ws-slug" error={slugError} hint={`app.bugsense.io/${form.slug}`}>
                    <Input id="ws-slug" value={form.slug} aria-invalid={!!slugError} onChange={(e) => { setErrors((x) => ({ ...x, slug: "" })); set("slug", e.target.value.toLowerCase()) }} className="font-mono" />
                  </Field>
                </div>
                <Field label="Description" htmlFor="ws-desc" optional>
                  <Textarea id="ws-desc" value={form.description} onChange={(e) => set("description", e.target.value)} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Time zone" htmlFor="ws-tz">
                    <Select value={form.timezone} onValueChange={(v) => set("timezone", v)} disabled={!editable}>
                      <SelectTrigger id="ws-tz" className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>{["UTC", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles", "Asia/Karachi", "Asia/Singapore"].map((t) => <SelectItem key={t} value={t}>{t.replace("_", " ")}</SelectItem>)}</SelectContent>
                    </Select>
                  </Field>
                  <Field label="Week starts on" htmlFor="ws-week">
                    <Select value={form.weekStart} onValueChange={(v) => set("weekStart", v as "monday" | "sunday")} disabled={!editable}>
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
              <CardHeader><CardTitle>Test management</CardTitle><CardDescription>Workspace defaults</CardDescription></CardHeader>
              <CardContent className="grid gap-4">
                {([
                  ["requireReview", "Require review of AI-generated cases", "AI drafts stay pending until a QA lead or engineer accepts them."],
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
                <CardDescription>Extra fields for defects, test cases and requirements. Saved with the workspace settings.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {fields.length === 0 && <p className="text-body-sm text-muted-foreground">No custom fields yet.</p>}
                {fields.map((f) => (
                  <div key={f.id} className="flex items-center gap-3 rounded-lg border border-border p-2.5">
                    <GripVertical className="size-4 text-subtle-foreground" aria-hidden />
                    <span className="flex-1 text-body-sm font-medium">{f.name}</span>
                    <Badge variant="neutral">{f.type}</Badge>
                    <Select value={f.entity} onValueChange={(v) => set("customFields", fields.map((y) => (y.id === f.id ? { ...y, entity: v } : y)))} disabled={!editable}>
                      <SelectTrigger size="sm" className="h-7 w-32 text-body-sm" aria-label={`Applies to for ${f.name}`}><SelectValue /></SelectTrigger>
                      <SelectContent>{["Defect", "Test case", "Requirement"].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
                    </Select>
                    <label className="flex items-center gap-1.5 text-caption text-muted-foreground">Required <Switch size="sm" checked={f.required} onCheckedChange={(v) => set("customFields", fields.map((y) => (y.id === f.id ? { ...y, required: v } : y)))} /></label>
                    <Button size="icon-sm" variant="ghost" aria-label={`Delete ${f.name}`} onClick={() => confirm({ title: `Delete “${f.name}”?`, description: "The field is removed when you save.", destructive: true, confirmLabel: "Delete field", onConfirm: () => set("customFields", fields.filter((y) => y.id !== f.id)) })}><Trash2 /></Button>
                  </div>
                ))}
                <form className="mt-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!newField.trim()) return; set("customFields", [...fields, { id: crypto.randomUUID(), name: newField.trim(), type: "Text", entity: "Defect", required: false }]); setNewField("") }}>
                  <Input value={newField} onChange={(e) => setNewField(e.target.value)} placeholder="New field name, e.g. Device model" aria-label="New field name" />
                  <Button type="submit" variant="outline" disabled={!newField.trim()}><Plus /> Add field</Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </fieldset>

        <TabsContent value="security" className="flex max-w-3xl flex-col gap-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" /> Authentication</CardTitle></CardHeader>
            <CardContent className="flex items-start gap-3 text-body-sm text-muted-foreground">
              <Lock className="mt-0.5 size-4 shrink-0" />
              <p>Sign-in, two-factor authentication, single sign-on and session length are managed by the identity provider (Clerk). They appear here once Clerk is connected for this workspace.</p>
            </CardContent>
          </Card>
        </TabsContent>

        {can["org:delete"] && (
          <TabsContent value="danger" className="flex max-w-3xl flex-col gap-4">
            <Card className="border-danger/30">
              <CardHeader><CardTitle className="flex items-center gap-2 text-danger-foreground"><AlertTriangle className="size-4" /> Danger zone</CardTitle><CardDescription>These actions affect everyone in the workspace.</CardDescription></CardHeader>
              <CardContent className="flex flex-col divide-y divide-border text-body-sm">
                <div className="pb-4"><div className="font-medium">Transfer ownership</div><div className="text-caption text-muted-foreground">Make an admin the owner from Team members by changing roles; ownership transfer with acceptance arrives with Clerk.</div></div>
                <div className="pt-4"><div className="font-medium">Delete workspace</div><div className="text-caption text-muted-foreground">Workspace deletion runs as a background job with a 30-day grace period and an export. It isn’t available yet; contact support to delete a workspace.</div></div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
      {editable && <SaveBar dirty={dirty} saving={saving} onSave={save} onReset={() => setForm(saved)} />}
      {confirmDialog}
    </div>
  )
}
