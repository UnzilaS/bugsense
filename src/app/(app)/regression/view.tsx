"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import { Play, Plus, Sparkles, Repeat, Trash2, Shuffle, Gauge, ListChecks } from "lucide-react"

import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { PageHeader, Sparkline, StatCard, Field } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { HealthBadge } from "@/components/patterns/status"
import { DataTable, SortableHeader, selectColumn, facetFilter } from "@/components/data-table/data-table"
import { PersonAvatar, useWorkspace } from "@/components/shell/workspace"
import { useServerState } from "@/hooks/use-server-state"
import { call } from "@/lib/action-client"
import { createSuiteAction, deleteSuiteAction } from "@/modules/regression/actions"
import { createTestRunAction } from "@/modules/test-runs/actions"
import { requestGenerationAction } from "@/modules/ai/actions"
import type { RegressionSuite } from "../_data/types"

const kindMeta = {
  static: { label: "Static", variant: "neutral" },
  rule_based: { label: "Rule-based", variant: "info" },
  ai_selected: { label: "AI-selected", variant: "default" },
} as const

export function RegressionView({ initial }: { initial: RegressionSuite[] }) {
  const router = useRouter()
  const { projects } = useWorkspace()
  const [data, setData] = useServerState(initial)
  const [starting, setStarting] = React.useState<string | null>(null)
  const [aiOpen, setAiOpen] = React.useState(false)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const ran = data.filter((s) => s.trend.length)

  const run = async (s: RegressionSuite) => {
    if (!s.cases) return toast.error(`${s.name} has no cases`, { description: "Add cases to the suite before running it." })
    setStarting(s.id)
    const res = await call(createTestRunAction({ projectKey: s.project, regressionSuiteId: s.id, name: `${s.name} run` }), { success: `Run started for ${s.name}` })
    setStarting(null)
    if (res) router.push(`/test-execution?run=${(res as { id: string }).id}`)
  }

  const remove = async (rows: RegressionSuite[]) => {
    const results = await Promise.all(rows.map((r) => call(deleteSuiteAction({ projectKey: r.project, suiteId: r.id }))))
    const ok = results.filter(Boolean).length
    if (!ok) return
    const ids = rows.map((r) => r.id)
    setData((d) => d.filter((x) => !ids.includes(x.id)))
    toast.success(`${ok} suite${ok > 1 ? "s" : ""} deleted`)
    router.refresh()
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
          <span className="text-caption text-muted-foreground">{row.original.lastRun ? `Last run ${timeAgo(row.original.lastRun)}` : "Never run"}</span>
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
        if (!s.trend.length) return <span className="text-caption text-subtle-foreground">Not run yet</span>
        return (
          <div className="flex items-center gap-3">
            <span className="w-11 tabular-nums">{s.passRate}%</span>
            {s.trend.length > 1 && <Sparkline data={s.trend} color={color} className="w-20" height={22} fill={false} />}
          </div>
        )
      },
    },
    { accessorKey: "status", meta: { label: "Health" }, header: "Health", cell: ({ row }) => <HealthBadge health={row.original.status} />, filterFn: facetFilter },
    { accessorKey: "owner", meta: { label: "Owner" }, header: "Owner", cell: ({ row }) => <PersonAvatar id={row.original.owner} /> },
    {
      id: "actions",
      enableHiding: false,
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <Button size="xs" variant="outline" loading={starting === row.original.id} onClick={(e) => { e.stopPropagation(); run(row.original) }}>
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
            <Button size="sm" onClick={() => setAiOpen(true)}><Sparkles /> AI select for a change</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Suites" value={data.length} icon={Repeat} color="var(--primary)" />
        <StatCard index={1} label="Avg. pass rate" value={ran.length ? `${(ran.reduce((a, s) => a + s.passRate, 0) / ran.length).toFixed(1)}%` : "–"} icon={Gauge} color="var(--success)" />
        <StatCard index={2} label="Flaky or failing" value={data.filter((s) => s.status !== "healthy").length} icon={Shuffle} color="var(--warning)" />
        <StatCard index={3} label="Cases in suites" value={data.reduce((a, s) => a + s.cases, 0)} icon={ListChecks} color="var(--info)" />
      </div>

      <DataTable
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
          {
            label: "Delete",
            icon: Trash2,
            destructive: true,
            onClick: (rows, clear) =>
              confirm({
                title: `Delete ${rows.length} suite${rows.length > 1 ? "s" : ""}?`,
                description: "Test cases stay in the library. Past runs stay in reports.",
                destructive: true,
                confirmLabel: "Delete",
                onConfirm: () => { clear(); return remove(rows) },
              }),
          },
        ]}
      />

      <AiSelectDialog open={aiOpen} onOpenChange={setAiOpen} />
      <CreateSuiteDialog open={createOpen} onOpenChange={setCreateOpen} onCreate={() => router.refresh()} />
      {confirmDialog}
    </div>
  )
}

function AiSelectDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter()
  const { projects } = useWorkspace()
  const [project, setProject] = React.useState(projects[0]?.key ?? "")
  const [change, setChange] = React.useState("")
  const [error, setError] = React.useState<string>()
  const [saving, setSaving] = React.useState(false)

  const submit = async () => {
    if (change.trim().length < 10) return setError("Describe the change in a sentence or paste the PR summary.")
    setSaving(true)
    const res = await call(requestGenerationAction({ projectKey: project, kind: "REGRESSION_SELECTION", title: `Regression selection: ${change.trim().slice(0, 60)}`, instructions: change.trim() }))
    setSaving(false)
    if (!res) return
    toast.success("AI selection queued", { description: "The ranked cases appear in AI history for review.", action: { label: "Open history", onClick: () => router.push("/ai/history") } })
    setChange("")
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /> AI regression selection</DialogTitle>
          <DialogDescription>Describe what changed. BugSense ranks the cases in the project most likely to break.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Project" htmlFor="ai-project">
            <Select value={project} onValueChange={setProject}>
              <SelectTrigger id="ai-project" className="w-full"><SelectValue placeholder="Choose a project" /></SelectTrigger>
              <SelectContent>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="What changed" htmlFor="ai-change" required error={error} hint="A PR title and summary, or the modules touched.">
            <Textarea id="ai-change" className="min-h-28" value={change} aria-invalid={!!error} onChange={(e) => { setChange(e.target.value); setError(undefined) }} placeholder="Ledger: net fees on partial refunds. Touches refunds, fee calculation and the payout report." />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} loading={saving} disabled={!project}>Analyze change</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const RULES = {
  critical: { label: "Critical and high priority", rule: { priority: ["CRITICAL", "HIGH"] } },
  regression: { label: "Cases marked for regression", rule: { regressionOnly: true } },
  all: { label: "All cases in the project", rule: {} },
} as const

function CreateSuiteDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (v: boolean) => void; onCreate: () => void }) {
  const { projects } = useWorkspace()
  const [name, setName] = React.useState("")
  const [project, setProject] = React.useState(projects[0]?.key ?? "")
  const [rule, setRule] = React.useState<keyof typeof RULES>("critical")
  const [error, setError] = React.useState<string>()
  const [saving, setSaving] = React.useState(false)

  const submit = async () => {
    if (name.trim().length < 2) return setError("Give the suite a name.")
    setSaving(true)
    const res = await call(createSuiteAction({ projectKey: project, name: name.trim(), kind: "RULE_BASED", rule: RULES[rule].rule }), { success: `${name.trim()} created` })
    setSaving(false)
    if (!res) return
    setName("")
    onOpenChange(false)
    onCreate()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New regression suite</DialogTitle>
          <DialogDescription>Rule-based suites pick up every case that matches the rule when you create them.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Name" htmlFor="rs-name" required error={error}>
            <Input id="rs-name" autoFocus value={name} aria-invalid={!!error} onChange={(e) => { setName(e.target.value); setError(undefined) }} placeholder="Payouts nightly" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Project" htmlFor="rs-project">
              <Select value={project} onValueChange={setProject}>
                <SelectTrigger id="rs-project" className="w-full"><SelectValue placeholder="Choose a project" /></SelectTrigger>
                <SelectContent>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Include" htmlFor="rs-rule">
              <Select value={rule} onValueChange={(v) => setRule(v as keyof typeof RULES)}>
                <SelectTrigger id="rs-rule" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(RULES).map(([k, r]) => <SelectItem key={k} value={k}>{r.label}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} loading={saving} disabled={!project}>Create suite</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
