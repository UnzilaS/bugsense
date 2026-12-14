"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Search, Plug, Settings2, Unplug, Webhook, Plus, Trash2, KeyRound, AlertTriangle, PlugZap } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo, formatDate } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { PageHeader, Field } from "@/components/patterns/primitives"
import { EmptyState, useConfirm } from "@/components/patterns/feedback"
import { useServerState } from "@/hooks/use-server-state"
import { call, firstErrors } from "@/lib/action-client"
import { createIntegrationAction, deleteIntegrationAction, updateIntegrationAction } from "@/modules/integrations/actions"

type Config = Record<string, string | number | boolean | null>
export type IntegrationRow = { id: string; provider: string; name: string; status: "connected" | "disconnected" | "error"; hasCredentials: boolean; config: Config | null; lastSyncAt: string | null; lastError: string | null; createdAt: string }

type Provider = {
  id: string
  name: string
  category: "Issue tracking" | "Source control" | "CI/CD" | "Communication" | "Automation"
  description: string
  color: string
  letter: string
  fields: { key: string; label: string; placeholder: string }[]
  secretHint: string
}

const PROVIDERS: Provider[] = [
  { id: "JIRA", name: "Jira", category: "Issue tracking", description: "Push defects to Jira and keep status in sync.", color: "#2684FF", letter: "J", fields: [{ key: "siteUrl", label: "Site URL", placeholder: "https://acme.atlassian.net" }, { key: "projectKey", label: "Jira project key", placeholder: "PAY" }], secretHint: "vercel-env:JIRA_TOKEN_ACME" },
  { id: "GITHUB", name: "GitHub", category: "Source control", description: "Link pull requests to cases and pick regression scope from diffs.", color: "#E6EDF3", letter: "G", fields: [{ key: "org", label: "Organization", placeholder: "acme" }, { key: "repo", label: "Repository", placeholder: "payments-api" }], secretHint: "vercel-env:GITHUB_APP_KEY" },
  { id: "GITLAB", name: "GitLab", category: "Source control", description: "Link merge requests and pipelines to test runs.", color: "#FC6D26", letter: "G", fields: [{ key: "baseUrl", label: "GitLab URL", placeholder: "https://gitlab.com" }, { key: "group", label: "Group or project", placeholder: "acme/payments" }], secretHint: "vercel-env:GITLAB_TOKEN" },
  { id: "GITHUB_ACTIONS", name: "GitHub Actions", category: "CI/CD", description: "Report automated test results from workflows as runs.", color: "#2088FF", letter: "A", fields: [{ key: "repo", label: "Repository", placeholder: "acme/payments-api" }, { key: "workflow", label: "Workflow file", placeholder: "e2e.yml" }], secretHint: "vercel-env:GHA_INGEST_KEY" },
  { id: "JENKINS", name: "Jenkins", category: "CI/CD", description: "Import JUnit results from Jenkins jobs.", color: "#D24939", letter: "J", fields: [{ key: "baseUrl", label: "Jenkins URL", placeholder: "https://ci.acme.dev" }, { key: "job", label: "Job", placeholder: "payments-e2e" }], secretHint: "vercel-env:JENKINS_KEY" },
  { id: "SLACK", name: "Slack", category: "Communication", description: "Post run results and critical defects to a channel.", color: "#E01E5A", letter: "S", fields: [{ key: "channel", label: "Channel", placeholder: "#qa-alerts" }], secretHint: "vercel-env:SLACK_BOT_KEY" },
  { id: "MICROSOFT_TEAMS", name: "Microsoft Teams", category: "Communication", description: "Send quality digests and alerts to a Teams channel.", color: "#6264A7", letter: "T", fields: [{ key: "team", label: "Team", placeholder: "Payments" }, { key: "channel", label: "Channel", placeholder: "QA" }], secretHint: "vercel-env:TEAMS_WEBHOOK_REF" },
]
const providerOf = (id: string) => PROVIDERS.find((p) => p.id === id)
const categories = ["All", "Issue tracking", "Source control", "CI/CD", "Communication"] as const
const statusMeta = { connected: { label: "Connected", variant: "success" }, disconnected: { label: "Not connected", variant: "neutral" }, error: { label: "Error", variant: "danger" } } as const

function Logo({ p, size = 40 }: { p: { color: string; letter: string }; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-lg border border-border bg-elevated font-heading font-semibold" style={{ width: size, height: size, color: p.color, fontSize: size * 0.42 }} aria-hidden>
      {p.letter}
    </span>
  )
}

export function IntegrationsView({ initial, canManage }: { initial: IntegrationRow[]; canManage: boolean }) {
  const router = useRouter()
  const [data, setData] = useServerState(initial)
  const [cat, setCat] = React.useState<(typeof categories)[number]>("All")
  const [q, setQ] = React.useState("")
  const [connecting, setConnecting] = React.useState<Provider | null>(null)
  const [managing, setManaging] = React.useState<IntegrationRow | null>(null)
  const [hookOpen, setHookOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()

  const match = (p: Provider) => (cat === "All" || p.category === cat) && `${p.name} ${p.description}`.toLowerCase().includes(q.toLowerCase())
  const connected = data.filter((i) => i.provider !== "WEBHOOK" && providerOf(i.provider) && match(providerOf(i.provider)!))
  const available = PROVIDERS.filter((p) => match(p) && !data.some((i) => i.provider === p.id))
  const hooks = data.filter((i) => i.provider === "WEBHOOK")

  const setStatus = async (i: IntegrationRow, status: "CONNECTED" | "DISCONNECTED") => {
    const res = await call(updateIntegrationAction({ integrationId: i.id, status }), { success: status === "CONNECTED" ? `${i.name} resumed` : `${i.name} paused` })
    if (!res) return
    setData((d) => d.map((x) => (x.id === i.id ? { ...x, status: status.toLowerCase() as IntegrationRow["status"] } : x)))
    setManaging((m) => (m && m.id === i.id ? { ...m, status: status.toLowerCase() as IntegrationRow["status"] } : m))
  }
  const remove = (i: IntegrationRow) =>
    confirm({
      title: `Remove ${i.name}?`,
      description: "BugSense stops syncing with it. Links already created stay, but won’t update.",
      destructive: true,
      confirmLabel: "Remove",
      onConfirm: async () => {
        if (!(await call(deleteIntegrationAction({ integrationId: i.id }), { success: `${i.name} removed` }))) return
        setData((d) => d.filter((x) => x.id !== i.id))
        setManaging(null)
        router.refresh()
      },
    })

  const card = (i: IntegrationRow, idx: number) => {
    const p = providerOf(i.provider)!
    const m = statusMeta[i.status]
    return (
      <motion.div key={i.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { delay: idx * 0.02 } }} exit={{ opacity: 0 }} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-border-strong">
        <div className="flex items-start gap-3">
          <Logo p={p} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-body font-medium">{i.name}</span>
            <span className="text-caption text-muted-foreground">{p.name} · {p.category}</span>
          </div>
          <Badge variant={m.variant} dot>{m.label}</Badge>
        </div>
        {i.lastError ? <p className="line-clamp-2 text-body-sm text-danger-foreground">{i.lastError}</p> : <p className="text-body-sm text-muted-foreground">{p.description}</p>}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
          <span className="text-caption text-subtle-foreground">{i.lastSyncAt ? `Synced ${timeAgo(i.lastSyncAt)}` : i.hasCredentials ? "Waiting for first sync" : "Needs a credential"}</span>
          <Button size="sm" variant="outline" onClick={() => setManaging(i)}><Settings2 /> {canManage ? "Manage" : "Details"}</Button>
        </div>
      </motion.div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Integrations" description="Connect issue trackers, CI pipelines and chat so test results flow where your team works." className="pb-0" />

      {!canManage && <p className="-mt-2 text-body-sm text-muted-foreground">Only workspace owners and admins can connect or change integrations.</p>}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Category">
          {categories.map((c) => (
            <button key={c} role="tab" aria-selected={cat === c} onClick={() => setCat(c)} className={cn("rounded-full border px-3 py-1 text-body-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", cat === c ? "border-primary/50 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground")}>{c}</button>
          ))}
        </div>
        <div className="relative lg:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search integrations…" className="pl-8" aria-label="Search integrations" />
        </div>
      </div>

      {connected.length === 0 && available.length === 0 ? (
        <EmptyState icon={Plug} title="No integrations found" description="Try another category or search term." secondaryAction={<Button size="sm" variant="outline" onClick={() => { setQ(""); setCat("All") }}>Clear filters</Button>} />
      ) : (
        <>
          {connected.length > 0 && (
            <section>
              <h2 className="mb-3 text-heading-4">Set up <span className="text-body-sm font-normal text-subtle-foreground">{connected.length}</span></h2>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3"><AnimatePresence initial={false}>{connected.map(card)}</AnimatePresence></div>
            </section>
          )}
          {available.length > 0 && (
            <section>
              <h2 className="mb-3 text-heading-4">Available <span className="text-body-sm font-normal text-subtle-foreground">{available.length}</span></h2>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {available.map((p, idx) => (
                  <motion.div key={p.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { delay: idx * 0.02 } }} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-border-strong">
                    <div className="flex items-start gap-3">
                      <Logo p={p} />
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5"><span className="text-body font-medium">{p.name}</span><span className="text-caption text-muted-foreground">{p.category}</span></div>
                    </div>
                    <p className="text-body-sm text-muted-foreground">{p.description}</p>
                    <div className="mt-auto flex justify-end border-t border-border pt-3">
                      <Button size="sm" variant="soft" disabled={!canManage} onClick={() => setConnecting(p)}><Plug /> Set up</Button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Webhook className="size-4" /> Webhooks</CardTitle>
          <CardDescription>Send BugSense events to your own endpoints.</CardDescription>
          {canManage && <CardAction><Button size="sm" variant="outline" onClick={() => setHookOpen(true)}><Plus /> Add endpoint</Button></CardAction>}
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {hooks.length === 0 && <div className="rounded-lg border border-dashed border-border p-6 text-center text-body-sm text-muted-foreground">No webhooks yet.</div>}
          {hooks.map((h) => (
            <div key={h.id} className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate font-mono text-body-sm">{String(h.config?.url ?? h.name)}</span>
                <div className="flex flex-wrap gap-1">{String(h.config?.events ?? "").split(",").filter(Boolean).map((e) => <Badge key={e} variant="neutral" className="font-mono">{e}</Badge>)}</div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={statusMeta[h.status].variant} dot>{h.status === "connected" ? "Active" : h.status === "error" ? "Error" : "Paused"}</Badge>
                {canManage && (
                  <>
                    <Button size="xs" variant="ghost" onClick={() => setStatus(h, h.status === "connected" ? "DISCONNECTED" : "CONNECTED")}>{h.status === "connected" ? "Pause" : "Resume"}</Button>
                    <Button size="icon-sm" variant="ghost" aria-label="Delete webhook" onClick={() => remove(h)}><Trash2 /></Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <ConnectDialog key={connecting?.id ?? "none"} provider={connecting} onClose={() => setConnecting(null)} onConnected={() => router.refresh()} />
      <ManageSheet key={managing?.id ?? "none"} integration={managing} canManage={canManage} onClose={() => setManaging(null)} onStatus={setStatus} onRemove={remove} onSaved={(i) => { setData((d) => d.map((x) => (x.id === i.id ? i : x))); setManaging(i) }} />
      <WebhookDialog open={hookOpen} onOpenChange={setHookOpen} onAdded={() => router.refresh()} />
      {confirmDialog}
    </div>
  )
}

const REF_PATTERN = /^[\w:\-./]+$/

function ConnectDialog({ provider: p, onClose, onConnected }: { provider: Provider | null; onClose: () => void; onConnected: () => void }) {
  const [name, setName] = React.useState(p?.name ?? "")
  const [config, setConfig] = React.useState<Record<string, string>>({})
  const [ref, setRef] = React.useState("")
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [saving, setSaving] = React.useState(false)

  const submit = async () => {
    if (!p) return
    if (ref && !REF_PATTERN.test(ref)) return setErrors({ credentialsRef: "Use a secret reference such as vercel-env:NAME, not the secret itself." })
    setSaving(true)
    const res = await createIntegrationAction({ provider: p.id, name: name.trim(), config: Object.fromEntries(Object.entries(config).filter(([, v]) => v.trim())), credentialsRef: ref.trim() || undefined })
    setSaving(false)
    if (!res.ok) {
      setErrors(firstErrors(res.error.fieldErrors))
      return toast.error(`Couldn’t add ${p.name}`, { description: res.error.message })
    }
    toast.success(`${name.trim()} added`, { description: ref ? "BugSense will use the stored credential to sync." : "Add a credential reference to start syncing." })
    onConnected()
    onClose()
  }

  return (
    <Dialog open={!!p} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        {p && (
          <>
            <DialogHeader className="flex-row items-center gap-3">
              <Logo p={p} size={44} />
              <div className="flex flex-col gap-1"><DialogTitle>Set up {p.name}</DialogTitle><DialogDescription>{p.description}</DialogDescription></div>
            </DialogHeader>
            <div className="grid gap-4">
              <Field label="Name" htmlFor="ig-name" required error={errors.name}>
                <Input id="ig-name" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              {p.fields.map((f) => (
                <Field key={f.key} label={f.label} htmlFor={`ig-${f.key}`}>
                  <Input id={`ig-${f.key}`} value={config[f.key] ?? ""} onChange={(e) => setConfig((c) => ({ ...c, [f.key]: e.target.value }))} placeholder={f.placeholder} />
                </Field>
              ))}
              <Field label="Credential reference" htmlFor="ig-ref" optional error={errors.credentialsRef} hint="The name of a secret in your secret manager. Never paste the token itself here.">
                <Input id="ig-ref" value={ref} onChange={(e) => { setRef(e.target.value); setErrors({}) }} placeholder={p.secretHint} className="font-mono" />
              </Field>
              <p className="flex items-start gap-2 text-caption text-subtle-foreground"><KeyRound className="mt-0.5 size-3.5 shrink-0" /> Sign-in through {p.name} (OAuth) is not available yet. Ask an admin to store the credential and give it a reference.</p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button loading={saving} disabled={name.trim().length < 2} onClick={submit}>Add {p.name}</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function ManageSheet({ integration: i, canManage, onClose, onStatus, onRemove, onSaved }: { integration: IntegrationRow | null; canManage: boolean; onClose: () => void; onStatus: (i: IntegrationRow, s: "CONNECTED" | "DISCONNECTED") => void; onRemove: (i: IntegrationRow) => void; onSaved: (i: IntegrationRow) => void }) {
  const p = i ? providerOf(i.provider) : undefined
  const [name, setName] = React.useState(i?.name ?? "")
  const [config, setConfig] = React.useState<Record<string, string>>(() => Object.fromEntries(Object.entries(i?.config ?? {}).map(([k, v]) => [k, v == null ? "" : String(v)])))
  const [ref, setRef] = React.useState("")
  const [error, setError] = React.useState<string>()
  const [saving, setSaving] = React.useState(false)

  const save = async () => {
    if (!i) return
    if (ref && !REF_PATTERN.test(ref)) return setError("Use a secret reference such as vercel-env:NAME, not the secret itself.")
    setSaving(true)
    const res = await call(updateIntegrationAction({ integrationId: i.id, name: name.trim(), config: Object.fromEntries(Object.entries(config).filter(([, v]) => v.trim())), credentialsRef: ref.trim() || undefined }), { success: "Integration saved" })
    setSaving(false)
    if (!res) return
    setRef("")
    onSaved({ ...i, name: name.trim(), config, hasCredentials: i.hasCredentials || !!ref.trim() })
  }

  return (
    <Sheet open={!!i} onOpenChange={(v) => !v && onClose()}>
      <SheetContent>
        {i && p && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-3"><Logo p={p} /><Badge variant={statusMeta[i.status].variant} dot>{statusMeta[i.status].label}</Badge></div>
              <SheetTitle>{i.name}</SheetTitle>
              <SheetDescription>{p.name} · added {formatDate(i.createdAt)}{i.lastSyncAt ? ` · last synced ${timeAgo(i.lastSyncAt)}` : ""}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-4 overflow-y-auto px-5">
              {i.lastError && <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/8 p-3 text-body-sm text-danger-foreground"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> {i.lastError}</div>}
              <div className="flex items-center gap-2 rounded-lg border border-border p-3 text-body-sm">
                <KeyRound className="size-4 text-muted-foreground" />
                {i.hasCredentials ? "A credential reference is stored." : "No credential yet, so nothing syncs."}
              </div>
              {canManage ? (
                <>
                  <Field label="Name" htmlFor="mg-name"><Input id="mg-name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
                  {p.fields.map((f) => (
                    <Field key={f.key} label={f.label} htmlFor={`mg-${f.key}`}>
                      <Input id={`mg-${f.key}`} value={config[f.key] ?? ""} onChange={(e) => setConfig((c) => ({ ...c, [f.key]: e.target.value }))} placeholder={f.placeholder} />
                    </Field>
                  ))}
                  <Field label={i.hasCredentials ? "Replace credential reference" : "Credential reference"} htmlFor="mg-ref" optional error={error} hint="The name of a secret in your secret manager, never the secret itself.">
                    <Input id="mg-ref" value={ref} onChange={(e) => { setRef(e.target.value); setError(undefined) }} placeholder={p.secretHint} className="font-mono" />
                  </Field>
                </>
              ) : (
                <dl className="grid gap-2 text-body-sm">
                  {p.fields.map((f) => <div key={f.key} className="flex justify-between gap-3"><dt className="text-muted-foreground">{f.label}</dt><dd className="truncate">{String(i.config?.[f.key] ?? "–")}</dd></div>)}
                </dl>
              )}
            </div>
            {canManage && (
              <SheetFooter>
                <Button variant="destructive-soft" onClick={() => onRemove(i)}><Trash2 /> Remove</Button>
                {i.status === "connected" ? (
                  <Button variant="outline" onClick={() => onStatus(i, "DISCONNECTED")}><Unplug /> Pause</Button>
                ) : (
                  <Button variant="outline" disabled={!i.hasCredentials} onClick={() => onStatus(i, "CONNECTED")}><PlugZap /> Resume</Button>
                )}
                <Button loading={saving} disabled={name.trim().length < 2} onClick={save}>Save</Button>
              </SheetFooter>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

const EVENTS = ["run.completed", "run.failed", "defect.created", "defect.resolved", "plan.completed", "ai.generation.completed"]

function WebhookDialog({ open, onOpenChange, onAdded }: { open: boolean; onOpenChange: (v: boolean) => void; onAdded: () => void }) {
  const [url, setUrl] = React.useState("")
  const [events, setEvents] = React.useState<string[]>(["run.completed"])
  const [error, setError] = React.useState<string>()
  const [saving, setSaving] = React.useState(false)

  const submit = async () => {
    if (!/^https:\/\/[^\s/$.?#].[^\s]*$/.test(url)) return setError("Use a full https:// URL.")
    setSaving(true)
    const res = await call(createIntegrationAction({ provider: "WEBHOOK", name: new URL(url).host + new URL(url).pathname, config: { url, events: events.join(",") } }), { success: "Webhook added", description: "It starts sending once a signing secret is set up." })
    setSaving(false)
    if (!res) return
    setUrl("")
    onOpenChange(false)
    onAdded()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Add webhook endpoint</DialogTitle><DialogDescription>BugSense sends a POST with a JSON body for each event you pick.</DialogDescription></DialogHeader>
        <div className="grid gap-4">
          <Field label="Endpoint URL" htmlFor="wh-url" required error={error}>
            <Input id="wh-url" autoFocus value={url} aria-invalid={!!error} onChange={(e) => { setUrl(e.target.value); setError(undefined) }} placeholder="https://example.com/hooks/bugsense" className="font-mono" />
          </Field>
          <Field label="Events">
            <div className="grid grid-cols-2 gap-2">
              {EVENTS.map((e) => <label key={e} className="flex items-center gap-2 font-mono text-caption"><Checkbox checked={events.includes(e)} onCheckedChange={(v) => setEvents((s) => (v ? [...s, e] : s.filter((x) => x !== e)))} />{e}</label>)}
            </div>
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button loading={saving} disabled={!events.length} onClick={submit}>Add endpoint</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
