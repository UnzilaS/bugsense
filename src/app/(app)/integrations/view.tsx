"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Search, Plug, CheckCircle2, RefreshCw, Settings2, Unplug, ShieldCheck, Webhook, Plus, Trash2, Copy } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { PageHeader, Field } from "@/components/patterns/primitives"
import { EmptyState, useConfirm } from "@/components/patterns/feedback"
import { integrations as seed, projects, type Integration } from "@/mocks/data"

const categories = ["All", "Issue tracking", "Source control", "CI/CD", "Communication", "Automation", "Identity"] as const

function Logo({ i, size = 40 }: { i: Integration; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-lg border border-border bg-elevated font-heading font-semibold" style={{ width: size, height: size, color: i.color, fontSize: size * 0.42 }} aria-hidden>
      {i.letter}
    </span>
  )
}

export function IntegrationsView() {
  const [data, setData] = React.useState(seed)
  const [cat, setCat] = React.useState<(typeof categories)[number]>("All")
  const [q, setQ] = React.useState("")
  const [connecting, setConnecting] = React.useState<Integration | null>(null)
  const [managing, setManaging] = React.useState<Integration | null>(null)
  const [hooks, setHooks] = React.useState([
    { id: "wh1", url: "https://ci.acme.dev/hooks/bugsense", events: ["run.completed", "defect.created"], active: true },
    { id: "wh2", url: "https://hooks.acme.dev/quality-digest", events: ["plan.completed"], active: false },
  ])
  const [hookOpen, setHookOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()

  const list = data.filter((i) => (cat === "All" || i.category === cat) && (i.name + i.description).toLowerCase().includes(q.toLowerCase()))
  const connected = list.filter((i) => i.connected)
  const available = list.filter((i) => !i.connected)

  const disconnect = (i: Integration) =>
    confirm({
      title: `Disconnect ${i.name}?`,
      description: "Sync stops immediately. Links already created in BugSense stay, but won't update.",
      destructive: true,
      confirmLabel: "Disconnect",
      onConfirm: () => { setData((d) => d.map((x) => (x.id === i.id ? { ...x, connected: false, lastSync: undefined } : x))); setManaging(null); toast.success(`${i.name} disconnected`) },
    })

  const card = (i: Integration, idx: number) => (
    <motion.div key={i.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { delay: idx * 0.02 } }} exit={{ opacity: 0 }} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-border-strong">
      <div className="flex items-start gap-3">
        <Logo i={i} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center gap-2"><span className="text-body font-medium">{i.name}</span>{i.popular && !i.connected && <Badge variant="neutral">Popular</Badge>}</div>
          <span className="text-caption text-muted-foreground">{i.category}</span>
        </div>
        {i.connected && <Badge variant="success" dot>Connected</Badge>}
      </div>
      <p className="text-body-sm text-muted-foreground">{i.description}</p>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3">
        <span className="text-caption text-subtle-foreground">{i.connected && i.lastSync ? `Synced ${timeAgo(i.lastSync)}` : "Not connected"}</span>
        {i.connected ? (
          <Button size="sm" variant="outline" onClick={() => setManaging(i)}><Settings2 /> Manage</Button>
        ) : (
          <Button size="sm" variant="soft" onClick={() => setConnecting(i)}><Plug /> Connect</Button>
        )}
      </div>
    </motion.div>
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Integrations" description="Connect issue trackers, CI pipelines and chat so test results flow where your team works." className="pb-0" />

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

      {list.length === 0 ? (
        <EmptyState icon={Plug} title="No integrations found" description="Try another category or search term." secondaryAction={<Button size="sm" variant="outline" onClick={() => { setQ(""); setCat("All") }}>Clear filters</Button>} />
      ) : (
        <>
          {connected.length > 0 && (
            <section>
              <h2 className="mb-3 text-heading-4">Connected <span className="text-body-sm font-normal text-subtle-foreground">{connected.length}</span></h2>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3"><AnimatePresence initial={false}>{connected.map(card)}</AnimatePresence></div>
            </section>
          )}
          {available.length > 0 && (
            <section>
              <h2 className="mb-3 text-heading-4">Available <span className="text-body-sm font-normal text-subtle-foreground">{available.length}</span></h2>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3"><AnimatePresence initial={false}>{available.map(card)}</AnimatePresence></div>
            </section>
          )}
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Webhook className="size-4" /> Webhooks</CardTitle>
          <CardDescription>Send BugSense events to your own endpoints. Payloads are signed with your workspace secret.</CardDescription>
          <CardAction><Button size="sm" variant="outline" onClick={() => setHookOpen(true)}><Plus /> Add endpoint</Button></CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {hooks.length === 0 && <div className="rounded-lg border border-dashed border-border p-6 text-center text-body-sm text-muted-foreground">No webhooks yet.</div>}
          {hooks.map((h) => (
            <div key={h.id} className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate font-mono text-body-sm">{h.url}</span>
                <div className="flex flex-wrap gap-1">{h.events.map((e) => <Badge key={e} variant="neutral" className="font-mono">{e}</Badge>)}</div>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={h.active} aria-label={`Enable ${h.url}`} onCheckedChange={(v) => { setHooks((x) => x.map((y) => (y.id === h.id ? { ...y, active: v } : y))); toast.success(v ? "Webhook enabled" : "Webhook paused") }} />
                <Button size="xs" variant="ghost" onClick={() => toast.success("Test event sent", { description: "200 OK in 142 ms" })}>Send test</Button>
                <Button size="icon-sm" variant="ghost" aria-label="Delete webhook" onClick={() => confirm({ title: "Delete this webhook?", description: h.url, destructive: true, confirmLabel: "Delete", onConfirm: () => { setHooks((x) => x.filter((y) => y.id !== h.id)); toast.success("Webhook deleted") } })}><Trash2 /></Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <ConnectDialog
        key={connecting?.id ?? "none"}
        integration={connecting}
        onClose={() => setConnecting(null)}
        onConnected={(i) => { setData((d) => d.map((x) => (x.id === i.id ? { ...x, connected: true, lastSync: "2026-12-14T09:00:00Z" } : x))); toast.success(`${i.name} connected`, { description: "First sync is running in the background." }) }}
      />
      <ManageSheet integration={managing} onClose={() => setManaging(null)} onDisconnect={disconnect} />
      <WebhookDialog open={hookOpen} onOpenChange={setHookOpen} onAdd={(h) => { setHooks((x) => [...x, h]); toast.success("Webhook added", { description: "Signing secret copied to clipboard." }) }} />
      {confirmDialog}
    </div>
  )
}

function ConnectDialog({ integration: i, onClose, onConnected }: { integration: Integration | null; onClose: () => void; onConnected: (i: Integration) => void }) {
  const [step, setStep] = React.useState<"scope" | "authorizing">("scope")
  const [project, setProject] = React.useState("all")
  return (
    <Dialog open={!!i} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        {i && (
          <>
            <DialogHeader className="flex-row items-center gap-3">
              <Logo i={i} size={44} />
              <div className="flex flex-col gap-1"><DialogTitle>Connect {i.name}</DialogTitle><DialogDescription>{i.description}</DialogDescription></div>
            </DialogHeader>
            <div className="grid gap-4">
              <Field label="Use with" htmlFor="ig-project">
                <Select value={project} onValueChange={setProject}>
                  <SelectTrigger id="ig-project" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="all">All projects</SelectItem>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <div className="flex flex-col gap-2 rounded-lg border border-border p-3 text-body-sm">
                <span className="flex items-center gap-2 font-medium"><ShieldCheck className="size-4 text-success" /> BugSense will be able to</span>
                {["Read issues, pull requests or pipeline results", "Create and update items you link from BugSense", "Post status back to the linked item"].map((s) => <span key={s} className="flex items-center gap-2 text-muted-foreground"><CheckCircle2 className="size-3.5" /> {s}</span>)}
              </div>
              <p className="text-caption text-subtle-foreground">You&apos;ll be sent to {i.name} to approve access. Preview: no real connection is made yet.</p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button loading={step === "authorizing"} onClick={() => { setStep("authorizing"); setTimeout(() => { onConnected(i); onClose() }, 1300) }}>Continue to {i.name}</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function ManageSheet({ integration: i, onClose, onDisconnect }: { integration: Integration | null; onClose: () => void; onDisconnect: (i: Integration) => void }) {
  const [syncing, setSyncing] = React.useState(false)
  const [opts, setOpts] = React.useState({ twoWay: true, autoCreate: false, comments: true })
  return (
    <Sheet open={!!i} onOpenChange={(v) => !v && onClose()}>
      <SheetContent>
        {i && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-3"><Logo i={i} /><Badge variant="success" dot>Connected</Badge></div>
              <SheetTitle>{i.name}</SheetTitle>
              <SheetDescription>{i.lastSync ? `Last synced ${timeAgo(i.lastSync)}` : "Waiting for first sync"} · connected by Maya Chen</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-4 overflow-y-auto px-5">
              {([
                ["twoWay", "Two-way sync", "Status changes flow both ways."],
                ["autoCreate", "Create items automatically", "Open an item when a critical defect is reported."],
                ["comments", "Mirror comments", "Comments appear in both tools."],
              ] as const).map(([k, l, d]) => (
                <label key={k} className="flex items-start justify-between gap-4 rounded-lg border border-border p-3">
                  <span className="flex flex-col gap-0.5"><span className="text-body-sm font-medium">{l}</span><span className="text-caption text-muted-foreground">{d}</span></span>
                  <Switch checked={opts[k]} onCheckedChange={(v) => { setOpts((o) => ({ ...o, [k]: v })); toast.success("Setting saved") }} />
                </label>
              ))}
              <div className="rounded-lg border border-border p-3">
                <div className="mb-2 text-micro text-subtle-foreground uppercase">Recent activity</div>
                {["Synced 128 items", "2 conflicts resolved automatically", "Created PAY-D-30 link"].map((a, n) => <div key={a} className="flex justify-between py-1 text-body-sm"><span>{a}</span><span className="text-caption text-subtle-foreground">{n + 1}h ago</span></div>)}
              </div>
            </div>
            <SheetFooter>
              <Button variant="destructive-soft" onClick={() => onDisconnect(i)}><Unplug /> Disconnect</Button>
              <Button variant="outline" loading={syncing} onClick={() => { setSyncing(true); setTimeout(() => { setSyncing(false); toast.success(`${i.name} synced`, { description: "14 items updated" }) }, 1200) }}><RefreshCw /> Sync now</Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

const EVENTS = ["run.completed", "run.failed", "defect.created", "defect.resolved", "plan.completed", "ai.generation.completed"]

function WebhookDialog({ open, onOpenChange, onAdd }: { open: boolean; onOpenChange: (v: boolean) => void; onAdd: (h: { id: string; url: string; events: string[]; active: boolean }) => void }) {
  const [url, setUrl] = React.useState("")
  const [events, setEvents] = React.useState<string[]>(["run.completed"])
  const [error, setError] = React.useState<string>()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Add webhook endpoint</DialogTitle><DialogDescription>We send a POST with a JSON body and an X-BugSense-Signature header.</DialogDescription></DialogHeader>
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
          <Button
            disabled={!events.length}
            onClick={async () => {
              if (!/^https:\/\/[^\s/$.?#].[^\s]*$/.test(url)) return setError("Use a full https:// URL.")
              try { await navigator.clipboard.writeText("whsec_preview_" + Math.random().toString(36).slice(2, 14)) } catch {}
              onAdd({ id: `wh${Date.now()}`, url, events, active: true })
              setUrl("")
              onOpenChange(false)
            }}
          >
            <Copy /> Add and copy secret
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
