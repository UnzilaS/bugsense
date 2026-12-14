"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "motion/react"
import { toast } from "sonner"
import {
  Play,
  Pencil,
  Copy,
  MoreHorizontal,
  Trash2,
  Sparkles,
  Link2,
  Bug,
  FileText,
  History,
  GitCompare,
  Plus,
  Check,
  X,
  ArrowLeft,
  GripVertical,
  Share2,
  Archive,
} from "lucide-react"

import { timeAgo, formatDuration, formatDate } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardAction } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { UserAvatar } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { EntityKey, PriorityLabel, RunStatusBadge, AutomationLabel, DefectStatusBadge, SeverityBadge, type RunStatusKey } from "@/components/patterns/status"
import { CreateDefectDialog } from "@/components/patterns/entity-forms"
import { testCaseByKey, requirements, defects, users, userById, type TestStep } from "@/mocks/data"

function Prop({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-center gap-2 py-1.5 text-body-sm">
      <span className="text-muted-foreground">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function TestCaseDetailView({ caseKey }: { caseKey: string }) {
  const router = useRouter()
  const tc = testCaseByKey(caseKey)!
  const req = requirements.find((r) => r.key === tc.requirement)
  const linkedDefects = defects.filter((d) => d.module === tc.module).slice(0, 3)
  const [steps, setSteps] = React.useState<TestStep[]>(tc.steps)
  const [editing, setEditing] = React.useState(false)
  const [draft, setDraft] = React.useState<TestStep[]>(tc.steps)
  const [priority, setPriority] = React.useState<string>(tc.priority)
  const [status, setStatus] = React.useState<string>(tc.status)
  const [owner, setOwner] = React.useState(tc.owner)
  const [defectOpen, setDefectOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()

  const history: { id: string; status: RunStatusKey; by: string; at: string; env: string; dur: number }[] = Array.from({ length: 8 }, (_, i) => ({
    id: `RUN-${5390 - i * 7}`,
    status: (["passed", "passed", "failed", "passed", "blocked", "passed", "passed", "failed"] as const)[i],
    by: ["u2", "u1", "u5", "u2", "u9", "u1", "u2", "u5"][i],
    at: new Date(new Date("2026-12-14T09:00:00Z").getTime() - (i * 2 + 1) * 86400000).toISOString(),
    env: i % 2 ? "Pre-prod" : "Staging",
    dur: 90 + ((i * 37) % 200),
  }))
  const passRate = Math.round((history.filter((h) => h.status === "passed").length / history.length) * 100)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Link href="/test-cases" className="inline-flex w-fit items-center gap-1.5 text-body-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Test cases
        </Link>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <EntityKey className="text-body-sm">{tc.key}</EntityKey>
              <Badge variant="outline">v{tc.version}</Badge>
              <Badge variant={status === "ready" ? "success" : status === "draft" ? "neutral" : "warning"} className="capitalize">{status}</Badge>
              {tc.source === "ai" && <Badge variant="default"><Sparkles /> AI generated</Badge>}
              {tc.flaky && <Badge variant="warning">Flaky</Badge>}
            </div>
            <h1 className="text-heading-1">{tc.title}</h1>
            <p className="text-body text-muted-foreground">
              {tc.module} · {tc.folder} · updated {timeAgo(tc.lastRunAt)} by {userById(tc.owner).name}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => { navigator.clipboard?.writeText(window.location.href); toast.success("Link copied") }}><Share2 /> Share</Button>
            <Button variant="outline" size="sm" onClick={() => { setDraft(steps); setEditing(true) }}><Pencil /> Edit steps</Button>
            <Button size="sm" onClick={() => router.push(`/test-execution?case=${tc.key}`)}><Play /> Run test</Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon-sm" aria-label="More actions"><MoreHorizontal /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => toast.success(`Duplicated as ${tc.project}-TC-${300 + tc.version}`)}><Copy /> Duplicate</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setDefectOpen(true)}><Bug /> Report defect</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => { setStatus("deprecated"); toast("Marked as deprecated") }}><Archive /> Deprecate</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() =>
                    confirm({
                      title: `Delete ${tc.key}?`,
                      description: "The case and all its versions are removed. Past run results stay in reports.",
                      destructive: true,
                      typeToConfirm: tc.key,
                      confirmLabel: "Delete test case",
                      onConfirm: () => {
                        toast.success(`${tc.key} deleted`)
                        router.push("/test-cases")
                      },
                    })
                  }
                >
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Tabs defaultValue="steps" className="min-w-0">
          <TabsList variant="line" className="mb-4">
            <TabsTrigger value="steps">Steps</TabsTrigger>
            <TabsTrigger value="history">Run history <Badge variant="neutral" className="ml-1">{history.length}</Badge></TabsTrigger>
            <TabsTrigger value="links">Linked items</TabsTrigger>
            <TabsTrigger value="versions">Versions</TabsTrigger>
          </TabsList>

          <TabsContent value="steps" className="flex flex-col gap-4">
            <Card>
              <CardHeader><CardTitle>Preconditions</CardTitle></CardHeader>
              <CardContent className="text-body-sm text-foreground/90">{tc.preconditions}</CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Test steps</CardTitle>
                <CardDescription>{steps.length} steps · avg. {formatDuration(tc.avgDuration)}</CardDescription>
                <CardAction className="flex gap-1">
                  {editing ? (
                    <>
                      <Button size="xs" variant="ghost" onClick={() => setEditing(false)}><X /> Cancel</Button>
                      <Button size="xs" onClick={() => { setSteps(draft.filter((s) => s.action.trim())); setEditing(false); toast.success(`Saved as v${tc.version + 1}`) }}><Check /> Save</Button>
                    </>
                  ) : (
                    <Button
                      size="xs"
                      variant="soft"
                      onClick={() => {
                        setSteps((s) => [...s, { action: "Repeat the request with an expired session token", expected: "API returns 401 and no record is created" }])
                        toast.success("AI suggested 1 additional negative step")
                      }}
                    >
                      <Sparkles /> Suggest steps
                    </Button>
                  )}
                </CardAction>
              </CardHeader>
              <CardContent>
                <AnimatePresence mode="wait" initial={false}>
                  {editing ? (
                    <motion.div key="edit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-2">
                      {draft.map((s, i) => (
                        <div key={i} className="grid grid-cols-[16px_20px_1fr_1fr_28px] items-start gap-2">
                          <GripVertical className="mt-2 size-4 text-subtle-foreground" />
                          <span className="mt-2 font-mono text-caption text-muted-foreground">{i + 1}</span>
                          <Textarea aria-label={`Step ${i + 1} action`} className="min-h-9" value={s.action} onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? { ...x, action: e.target.value } : x)))} />
                          <Textarea aria-label={`Step ${i + 1} expected`} className="min-h-9" value={s.expected} onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? { ...x, expected: e.target.value } : x)))} />
                          <Button size="icon-sm" variant="ghost" aria-label="Remove step" onClick={() => setDraft((d) => d.filter((_, j) => j !== i))}><Trash2 /></Button>
                        </div>
                      ))}
                      <Button size="sm" variant="ghost" className="self-start" onClick={() => setDraft((d) => [...d, { action: "", expected: "" }])}><Plus /> Add step</Button>
                    </motion.div>
                  ) : (
                    <motion.ol key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
                      <li className="grid grid-cols-[32px_1fr_1fr] gap-4 bg-elevated/40 px-4 py-2 text-caption text-muted-foreground">
                        <span>#</span><span>Action</span><span>Expected result</span>
                      </li>
                      {steps.map((s, i) => (
                        <li key={i} className="grid grid-cols-[32px_1fr_1fr] gap-4 px-4 py-3 text-body-sm">
                          <span className="grid size-6 place-items-center rounded-full bg-muted font-mono text-caption text-muted-foreground">{i + 1}</span>
                          <div className="flex flex-col gap-1">
                            <span className="text-foreground">{s.action}</span>
                            {s.data && <code className="w-fit rounded-xs bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">{s.data}</code>}
                          </div>
                          <span className="text-muted-foreground">{s.expected}</span>
                        </li>
                      ))}
                    </motion.ol>
                  )}
                </AnimatePresence>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history">
            <Card>
              <CardHeader>
                <CardTitle>Recent runs</CardTitle>
                <CardDescription>{passRate}% pass rate over the last {history.length} runs</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex h-10 items-end gap-1" aria-label="Run outcome history">
                  {[...history].reverse().map((h) => (
                    <div
                      key={h.id}
                      title={`${h.id}: ${h.status}`}
                      className="flex-1 rounded-sm"
                      style={{ height: h.status === "passed" ? "100%" : "60%", background: h.status === "passed" ? "var(--success)" : h.status === "failed" ? "var(--danger)" : "var(--warning)" }}
                    />
                  ))}
                </div>
                <div className="divide-y divide-border rounded-lg border border-border">
                  {history.map((h) => (
                    <div key={h.id} className="flex items-center gap-3 px-4 py-2.5 text-body-sm">
                      <span className="w-20 font-mono text-caption text-muted-foreground">{h.id}</span>
                      <RunStatusBadge status={h.status} />
                      <span className="text-muted-foreground">{h.env}</span>
                      <span className="ml-auto flex items-center gap-3">
                        <span className="text-caption text-muted-foreground tabular-nums">{formatDuration(h.dur)}</span>
                        <UserAvatar user={userById(h.by)} size="xs" />
                        <span className="w-16 text-right text-caption text-subtle-foreground">{timeAgo(h.at)}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="links" className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><FileText className="size-4 text-info" /> Requirement</CardTitle>
                <CardAction><Button size="xs" variant="ghost" onClick={() => toast("Choose a requirement to link (picker ships with the requirements API)")}><Link2 /> Link another</Button></CardAction>
              </CardHeader>
              <CardContent>
                {req && (
                  <Link href={`/requirements?open=${req.key}`} className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-border-strong">
                    <EntityKey>{req.key}</EntityKey>
                    <span className="flex-1 truncate text-body-sm text-foreground">{req.title}</span>
                    <Badge variant={req.coverage === 100 ? "success" : "warning"}>{req.coverage}% covered</Badge>
                  </Link>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Bug className="size-4 text-danger" /> Defects found by this case</CardTitle>
                <CardAction><Button size="xs" variant="ghost" onClick={() => setDefectOpen(true)}><Plus /> Report defect</Button></CardAction>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {linkedDefects.map((d) => (
                  <Link key={d.key} href={`/defects/${d.key}`} className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-border-strong">
                    <EntityKey>{d.key}</EntityKey>
                    <span className="flex-1 truncate text-body-sm text-foreground">{d.title}</span>
                    <SeverityBadge severity={d.severity} />
                    <DefectStatusBadge status={d.status} />
                  </Link>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="versions">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><GitCompare className="size-4" /> v{tc.version} compared with v{Math.max(1, tc.version - 1)}</CardTitle>
                <CardDescription>Changed {timeAgo(tc.lastRunAt)} by {userById(tc.owner).name}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-1 font-mono text-caption">
                <div className="rounded-md bg-danger/10 px-3 py-1.5 text-danger-foreground">− 3. Submit the request and wait</div>
                <div className="rounded-md bg-success/10 px-3 py-1.5 text-success-foreground">+ 3. Submit the request</div>
                <div className="rounded-md bg-success/10 px-3 py-1.5 text-success-foreground">+ Expected: A confirmation appears within 2 seconds</div>
                <div className="px-3 py-1.5 text-muted-foreground">  4. Check the audit log and resulting record</div>
              </CardContent>
            </Card>
            <div className="mt-4 flex flex-col gap-1">
              {Array.from({ length: tc.version }, (_, i) => tc.version - i).map((v) => (
                <div key={v} className="flex items-center gap-3 rounded-md px-3 py-2 text-body-sm hover:bg-accent">
                  <History className="size-3.5 text-muted-foreground" />
                  <span className="font-mono text-caption">v{v}</span>
                  <span className="text-muted-foreground">{v === tc.version ? "Current version" : `Edited ${formatDate(new Date(new Date("2026-12-14").getTime() - (tc.version - v) * 6 * 86400000).toISOString())}`}</span>
                  {v !== tc.version && (
                    <Button size="xs" variant="ghost" className="ml-auto" onClick={() => confirm({ title: `Restore v${v}?`, description: `This creates v${tc.version + 1} with the contents of v${v}.`, confirmLabel: "Restore", onConfirm: () => { toast.success(`Restored v${v} as v${tc.version + 1}`) } })}>
                      Restore
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>

        <aside className="flex flex-col gap-4">
          <Card size="sm">
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="flex flex-col divide-y divide-border">
              <Prop label="Status">
                <Select value={status} onValueChange={(v) => { setStatus(v); toast.success(`Status set to ${v}`) }}>
                  <SelectTrigger size="sm" className="h-7 w-full capitalize"><SelectValue /></SelectTrigger>
                  <SelectContent>{["draft", "ready", "deprecated"].map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                </Select>
              </Prop>
              <Prop label="Priority">
                <Select value={priority} onValueChange={(v) => { setPriority(v); toast.success("Priority updated") }}>
                  <SelectTrigger size="sm" className="h-7 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{(["critical", "high", "medium", "low"] as const).map((p) => <SelectItem key={p} value={p}><PriorityLabel priority={p} /></SelectItem>)}</SelectContent>
                </Select>
              </Prop>
              <Prop label="Owner">
                <Select value={owner} onValueChange={(v) => { setOwner(v); toast.success(`Assigned to ${userById(v).name}`) }}>
                  <SelectTrigger size="sm" className="h-7 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{users.filter((u) => u.status === "active").map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
                </Select>
              </Prop>
              <Prop label="Type"><span className="capitalize">{tc.type}</span></Prop>
              <Prop label="Automation"><AutomationLabel value={tc.automation} /></Prop>
              <Prop label="Last run"><RunStatusBadge status={tc.lastRun} /></Prop>
              <Prop label="Avg. duration">{formatDuration(tc.avgDuration)}</Prop>
              <Prop label="Tags">
                <div className="flex flex-wrap gap-1">{tc.tags.map((t) => <Badge key={t} variant="neutral">{t}</Badge>)}</div>
              </Prop>
            </CardContent>
          </Card>
          <Card size="sm" className="relative overflow-hidden">
            <div className="pointer-events-none absolute inset-0 bg-brand-glow" />
            <CardHeader className="relative"><CardTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /> AI review</CardTitle></CardHeader>
            <CardContent className="relative flex flex-col gap-2 text-body-sm">
              <p className="text-foreground/90">This case doesn’t cover an expired session or concurrent refunds. Consider adding 2 negative steps.</p>
              <Button size="xs" variant="soft" className="self-start" onClick={() => toast.success("2 negative variants generated", { description: "Find them in AI Generation History." })}>Generate variants</Button>
            </CardContent>
          </Card>
        </aside>
      </div>

      <CreateDefectDialog open={defectOpen} onOpenChange={setDefectOpen} defaultProject={tc.project} prefill={{ linkedCase: tc.key }} />
      {confirmDialog}
    </div>
  )
}
