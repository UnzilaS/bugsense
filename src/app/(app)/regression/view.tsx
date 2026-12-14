"use client"

import * as React from "react"
import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { motion } from "motion/react"
import { toast } from "sonner"
import { Play, Plus, Sparkles, GitPullRequest, Repeat, Trash2, Shuffle, Gauge, Clock, ShieldAlert, Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { PageHeader, Sparkline, StatCard, UserAvatar, Field } from "@/components/patterns/primitives"
import { useConfirm, useSimulatedLoading } from "@/components/patterns/feedback"
import { EntityKey, HealthBadge, PriorityLabel } from "@/components/patterns/status"
import { DataTable, SortableHeader, selectColumn, facetFilter } from "@/components/data-table/data-table"
import { regressionSuites as seed, testCases, projects, userById, type RegressionSuite } from "@/mocks/data"

const kindMeta = {
  static: { label: "Static", variant: "neutral" },
  rule_based: { label: "Rule-based", variant: "info" },
  ai_selected: { label: "AI-selected", variant: "default" },
} as const

const PRS = [
  { id: "2291", title: "Ledger: net fees on partial refunds", repo: "acme/payments", files: 14 },
  { id: "2304", title: "Payouts: move T+1 cutoff to 17:00 UTC", repo: "acme/payments", files: 6 },
  { id: "877", title: "Transfers: allow 3 decimal currencies", repo: "acme/mobile", files: 22 },
]

export function RegressionView() {
  const loading = useSimulatedLoading()
  const [data, setData] = React.useState(seed)
  const [running, setRunning] = React.useState<Record<string, number>>({})
  const [aiOpen, setAiOpen] = React.useState(false)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const flaky = testCases.filter((c) => c.flaky)

  const run = (s: RegressionSuite) => {
    if (running[s.id] !== undefined) return
    let v = 0
    setRunning((r) => ({ ...r, [s.id]: 0 }))
    const t = setInterval(() => {
      v += 8 + Math.random() * 14
      if (v < 100) {
        setRunning((r) => ({ ...r, [s.id]: v }))
        return
      }
      clearInterval(t)
      const base = s.passRate || 94
      const rate = Math.min(100, Math.round((base + (Math.random() * 4 - 1.5)) * 10) / 10)
      setData((d) => d.map((x) => (x.id === s.id ? { ...x, passRate: rate, lastRun: "2026-12-14T09:00:00Z", trend: [...x.trend.slice(1), rate] } : x)))
      setRunning((r) => {
        const next = { ...r }
        delete next[s.id]
        return next
      })
      toast[rate >= 90 ? "success" : "warning"](`${s.name} finished`, { description: `${rate}% passed across ${s.cases} cases` })
    }, 400)
    toast(`Running ${s.name}`, { description: `${s.cases} cases queued on Staging` })
  }

  const columns: ColumnDef<RegressionSuite, unknown>[] = [
    selectColumn<RegressionSuite>(),
    {
      accessorKey: "name",
      meta: { label: "Suite" },
      header: ({ column }) => <SortableHeader column={column} title="Suite" />,
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{row.original.name}</span>
          {running[row.original.id] !== undefined ? (
            <div className="flex items-center gap-2 text-caption text-info-foreground"><Loader2 className="size-3 animate-spin" /> Running <Progress value={running[row.original.id]} className="h-1 w-24" /></div>
          ) : (
            <span className="text-caption text-muted-foreground">Last run {timeAgo(row.original.lastRun)}</span>
          )}
        </div>
      ),
    },
    { accessorKey: "kind", meta: { label: "Type" }, header: "Type", cell: ({ row }) => <Badge variant={kindMeta[row.original.kind].variant}>{row.original.kind === "ai_selected" && <Sparkles />}{kindMeta[row.original.kind].label}</Badge>, filterFn: facetFilter },
    { accessorKey: "project", meta: { label: "Project" }, header: "Project", cell: ({ row }) => <span className="font-mono text-caption text-muted-foreground">{row.original.project}</span>, filterFn: facetFilter },
    { accessorKey: "cases", meta: { label: "Cases" }, header: ({ column }) => <SortableHeader column={column} title="Cases" />, cell: ({ row }) => <span className="tabular-nums">{row.original.cases}</span> },
    {
      accessorKey: "passRate",
      meta: { label: "Pass rate" },
      header: ({ column }) => <SortableHeader column={column} title="Pass rate" />,
      cell: ({ row }) => {
        const s = row.original
        const color = s.passRate >= 90 ? "var(--success)" : s.passRate >= 80 ? "var(--warning)" : "var(--danger)"
        const trend = s.trend.filter(Boolean)
        if (!s.passRate) return <span className="text-caption text-subtle-foreground">Not run yet</span>
        return (
          <div className="flex items-center gap-3">
            <span className="w-11 tabular-nums">{s.passRate}%</span>
            {trend.length > 1 && <Sparkline data={trend} color={color} className="w-20" height={22} fill={false} />}
          </div>
        )
      },
    },
    { accessorKey: "avgDuration", meta: { label: "Duration" }, header: "Duration", cell: ({ row }) => <span className="text-muted-foreground tabular-nums">{row.original.avgDuration}</span> },
    { accessorKey: "status", meta: { label: "Health" }, header: "Health", cell: ({ row }) => <HealthBadge health={row.original.status} />, filterFn: facetFilter },
    { accessorKey: "owner", meta: { label: "Owner" }, header: "Owner", cell: ({ row }) => <UserAvatar user={userById(row.original.owner)} /> },
    {
      id: "actions",
      enableHiding: false,
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <Button size="xs" variant="outline" disabled={running[row.original.id] !== undefined} onClick={(e) => { e.stopPropagation(); run(row.original) }}>
          <Play /> Run
        </Button>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Regression testing"
        description="Keep suites green between releases, and let AI pick the cases a change is most likely to break."
        className="pb-0"
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}><Plus /> New suite</Button>
            <Button size="sm" onClick={() => setAiOpen(true)}><Sparkles /> AI select from PR</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Suites" value={data.length} icon={Repeat} color="var(--primary)" />
        <StatCard index={1} label="Avg. pass rate" value={`${(data.reduce((a, s) => a + s.passRate, 0) / (data.length || 1)).toFixed(1)}%`} delta={-0.8} icon={Gauge} color="var(--success)" series={[92, 91, 92, 90, 91, 90, 90.4]} />
        <StatCard index={2} label="Flaky cases" value={flaky.length} delta={-12} invertDelta icon={Shuffle} color="var(--warning)" />
        <StatCard index={3} label="Time saved by AI" value="14.2" unit="h / week" delta={22} icon={Clock} color="var(--info)" />
      </div>

      <DataTable
        loading={loading}
        columns={columns}
        data={data}
        getRowId={(r) => r.id}
        searchPlaceholder="Search suites…"
        facets={[
          { columnId: "kind", title: "Type", options: Object.entries(kindMeta).map(([v, m]) => ({ value: v, label: m.label })) },
          { columnId: "status", title: "Health", options: [{ value: "healthy", label: "Healthy" }, { value: "flaky", label: "Flaky" }, { value: "failing", label: "Failing" }] },
          { columnId: "project", title: "Project", options: projects.map((p) => ({ value: p.key, label: p.name })) },
        ]}
        bulkActions={[
          { label: "Run selected", icon: Play, onClick: (rows, clear) => { rows.forEach(run); clear() } },
          {
            label: "Delete",
            icon: Trash2,
            destructive: true,
            onClick: (rows, clear) =>
              confirm({
                title: `Delete ${rows.length} suite${rows.length > 1 ? "s" : ""}?`,
                description: "Test cases stay in the library. Run history for these suites is removed.",
                destructive: true,
                confirmLabel: "Delete",
                onConfirm: () => { const ids = rows.map((r) => r.id); setData((d) => d.filter((x) => !ids.includes(x.id))); clear(); toast.success("Suites deleted") },
              }),
          },
        ]}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ShieldAlert className="size-4 text-warning" /> Flaky cases</CardTitle>
          <CardDescription>Cases whose result changed without a code change in the last 10 runs.</CardDescription>
          <CardAction><Button size="xs" variant="ghost" onClick={() => toast.success(`${flaky.length} cases quarantined`, { description: "They still run, but no longer fail the suite." })}>Quarantine all</Button></CardAction>
        </CardHeader>
        <CardContent className="grid gap-2 md:grid-cols-2">
          {flaky.slice(0, 8).map((c, i) => (
            <Link key={c.key} href={`/test-cases/${c.key}`} className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-border-strong">
              <EntityKey>{c.key}</EntityKey>
              <span className="flex-1 truncate text-body-sm">{c.title}</span>
              <span className="flex gap-0.5" aria-label="Last 8 results">
                {Array.from({ length: 8 }, (_, j) => (
                  <span key={j} className={cn("h-3.5 w-1 rounded-full", (i * 3 + j * 5) % 7 < 2 ? "bg-danger" : "bg-success")} />
                ))}
              </span>
            </Link>
          ))}
        </CardContent>
      </Card>

      <AiSelectDialog open={aiOpen} onOpenChange={setAiOpen} onAccept={(s) => { setData((d) => [s, ...d]); toast.success(`${s.name} created`, { action: { label: "Run now", onClick: () => run(s) } }) }} />
      <CreateSuiteDialog open={createOpen} onOpenChange={setCreateOpen} onCreate={(s) => { setData((d) => [s, ...d]); toast.success(`${s.name} created`) }} />
      {confirmDialog}
    </div>
  )
}

function AiSelectDialog({ open, onOpenChange, onAccept }: { open: boolean; onOpenChange: (v: boolean) => void; onAccept: (s: RegressionSuite) => void }) {
  const [pr, setPr] = React.useState(PRS[0].id)
  const [phase, setPhase] = React.useState<"pick" | "analyzing" | "result">("pick")
  const [picked, setPicked] = React.useState<string[]>([])
  const pull = PRS.find((p) => p.id === pr)!
  const project = pull.repo.endsWith("mobile") ? "MOB" : "PAY"
  const ranked = React.useMemo(
    () => testCases.filter((c) => c.project === project).slice(0, 10).map((c, i) => ({ c, score: Math.round(97 - i * 6.5 - (c.key.charCodeAt(c.key.length - 1) % 4)) })),
    [project]
  )

  const analyze = () => {
    setPhase("analyzing")
    setTimeout(() => { setPicked(ranked.filter((r) => r.score >= 60).map((r) => r.c.key)); setPhase("result") }, 1400)
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) setPhase("pick"); onOpenChange(v) }}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /> AI regression selection</DialogTitle>
          <DialogDescription>BugSense reads the diff, maps changed code to requirements and ranks the cases most likely to break.</DialogDescription>
        </DialogHeader>
        {phase === "pick" && (
          <div className="grid gap-2" role="radiogroup" aria-label="Pull request">
            {PRS.map((p) => (
              <button key={p.id} role="radio" aria-checked={pr === p.id} onClick={() => setPr(p.id)} className={cn("flex items-center gap-3 rounded-lg border p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", pr === p.id ? "border-primary/60 bg-primary/8" : "border-border hover:border-border-strong")}>
                <GitPullRequest className="size-4 text-success" />
                <div className="flex-1"><div className="text-body-sm font-medium">{p.title}</div><div className="font-mono text-caption text-muted-foreground">{p.repo}#{p.id} · {p.files} files changed</div></div>
              </button>
            ))}
          </div>
        )}
        {phase === "analyzing" && (
          <div className="flex flex-col items-center gap-3 py-10 text-body-sm text-muted-foreground">
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}><Sparkles className="size-6 text-primary" /></motion.div>
            Reading {pull.files} changed files and tracing impact…
          </div>
        )}
        {phase === "result" && (
          <div className="flex max-h-96 flex-col gap-1.5 overflow-y-auto">
            <div className="mb-1 text-caption text-muted-foreground">{picked.length} of {ranked.length} cases selected · est. {Math.round(picked.length * 4.5)} min manual effort</div>
            {ranked.map(({ c, score }) => (
              <label key={c.key} className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-2.5 transition-colors hover:border-border-strong">
                <Checkbox checked={picked.includes(c.key)} onCheckedChange={(v) => setPicked((p) => (v ? [...p, c.key] : p.filter((k) => k !== c.key)))} />
                <EntityKey>{c.key}</EntityKey>
                <span className="flex-1 truncate text-body-sm">{c.title}</span>
                <PriorityLabel priority={c.priority} hideLabel />
                <Badge variant={score >= 80 ? "danger" : score >= 60 ? "warning" : "neutral"} className="w-20 justify-center tabular-nums">{score}% risk</Badge>
              </label>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => (phase === "result" ? setPhase("pick") : (setPhase("pick"), onOpenChange(false)))}>{phase === "result" ? "Back" : "Cancel"}</Button>
          {phase !== "result" ? (
            <Button onClick={analyze} loading={phase === "analyzing"}>Analyze change</Button>
          ) : (
            <Button
              disabled={!picked.length}
              onClick={() => {
                onAccept({ id: `rs${Date.now()}`, name: `AI-selected: PR #${pull.id}`, project, kind: "ai_selected", cases: picked.length, lastRun: "2026-12-14T09:00:00Z", passRate: 0, avgDuration: `${Math.round(picked.length * 4.5)}m`, owner: "u1", trend: [0, 0, 0, 0, 0, 0, 0], status: "healthy" })
                setPhase("pick")
                onOpenChange(false)
              }}
            >
              Create suite with {picked.length} cases
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CreateSuiteDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (v: boolean) => void; onCreate: (s: RegressionSuite) => void }) {
  const [name, setName] = React.useState("")
  const [project, setProject] = React.useState("PAY")
  const [rule, setRule] = React.useState("critical")
  const [error, setError] = React.useState<string>()
  const count = testCases.filter((c) => c.project === project && (rule === "all" || (rule === "critical" ? c.priority === "critical" || c.priority === "high" : c.automation === "automated"))).length * 4
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New regression suite</DialogTitle>
          <DialogDescription>Rule-based suites update themselves as cases are added.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Name" htmlFor="rs-name" required error={error}>
            <Input id="rs-name" autoFocus value={name} aria-invalid={!!error} onChange={(e) => { setName(e.target.value); setError(undefined) }} placeholder="Payouts nightly" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Project" htmlFor="rs-project">
              <Select value={project} onValueChange={setProject}>
                <SelectTrigger id="rs-project" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Include" htmlFor="rs-rule">
              <Select value={rule} onValueChange={setRule}>
                <SelectTrigger id="rs-rule" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="critical">Critical and high priority</SelectItem>
                  <SelectItem value="automated">Automated cases</SelectItem>
                  <SelectItem value="all">All ready cases</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="rounded-lg bg-muted/50 px-3 py-2 text-body-sm text-muted-foreground">Matches <span className="font-medium text-foreground tabular-nums">{count}</span> cases today.</div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={() => {
              if (name.trim().length < 3) return setError("Use at least 3 characters.")
              onCreate({ id: `rs${Date.now()}`, name, project, kind: "rule_based", cases: count, lastRun: "2026-12-14T09:00:00Z", passRate: 0, avgDuration: "–", owner: "u1", trend: [0, 0, 0, 0, 0, 0, 0], status: "healthy" })
              setName("")
              onOpenChange(false)
            }}
          >
            Create suite
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
