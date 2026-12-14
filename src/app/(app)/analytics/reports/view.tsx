"use client"

import * as React from "react"
import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import { Download, Printer, Link2, PlayCircle } from "lucide-react"

import { formatDate, formatDuration } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { PageHeader, SegmentedBar } from "@/components/patterns/primitives"
import { EmptyState } from "@/components/patterns/feedback"
import { EntityKey, RunStatusBadge, type RunStatusKey } from "@/components/patterns/status"
import { DataTable, SortableHeader, selectColumn, facetFilter } from "@/components/data-table/data-table"
import { DonutChart, Legend } from "@/components/charts/charts"
import { useWorkspace } from "@/components/shell/workspace"
import { downloadCsv } from "@/lib/download"
import { runReport } from "../../_data/details"

type Counts = { total: number; passed: number; failed: number; blocked: number; skipped: number; untested: number; inProgress: number }
export type RunRow = { id: string; name: string; project: string; source: string; sourceKind: "plan" | "suite" | "adhoc"; environment: string; build: string; status: string; counts: Counts; at: string }
type Report = Extract<Awaited<ReturnType<typeof runReport>>, { ok: true }>["data"]

const runStatus: Record<string, { label: string; variant: "neutral" | "info" | "success" | "danger" }> = {
  not_started: { label: "Not started", variant: "neutral" },
  in_progress: { label: "In progress", variant: "info" },
  completed: { label: "Completed", variant: "success" },
  aborted: { label: "Aborted", variant: "danger" },
}
const sourceLabel = { plan: "Test plan", suite: "Regression suite", adhoc: "Ad hoc" } as const

const segs = (c: Counts) => [
  { name: "Passed", value: c.passed, color: "var(--success)" },
  { name: "Failed", value: c.failed, color: "var(--danger)" },
  { name: "Blocked", value: c.blocked, color: "var(--warning)" },
  { name: "Skipped", value: c.skipped, color: "var(--info)" },
  { name: "Untested", value: c.untested + c.inProgress, color: "var(--border-strong)" },
]

async function exportCsv(r: RunRow) {
  const res = await runReport(r.id)
  if (!res.ok) return toast.error(res.error.message)
  const rows = res.data.executions
  downloadCsv(`${r.project}-${r.name.replace(/[^\w-]+/g, "-")}.csv`, [
    ["case", "title", "priority", "module", "status", "assignee", "duration_s", "executed_at", "defects"],
    ...rows.map((e) => [e.caseKey, e.title, e.priority.toLowerCase(), e.module ?? "", e.status.toLowerCase(), e.assignee?.name ?? "", e.durationSec ?? "", e.executedAt ?? "", e.defects]),
  ])
  toast.success("CSV downloaded", { description: `${r.name} · ${rows.length} tests` })
}

export function ExecutionReportsView({ runs, openId }: { runs: RunRow[]; openId: string | null }) {
  const { projects } = useWorkspace()
  const [open, setOpen] = React.useState<RunRow | null>(() => runs.find((r) => r.id === openId) ?? null)

  const columns: ColumnDef<RunRow, unknown>[] = [
    selectColumn<RunRow>(),
    {
      accessorKey: "name",
      meta: { label: "Run" },
      header: ({ column }) => <SortableHeader column={column} title="Run" />,
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{row.original.name}</span>
          <span className="text-caption text-muted-foreground">{row.original.source}{row.original.environment ? ` · ${row.original.environment}` : ""}</span>
        </div>
      ),
    },
    { accessorKey: "sourceKind", meta: { label: "From" }, header: "From", cell: ({ row }) => <Badge variant="neutral">{sourceLabel[row.original.sourceKind]}</Badge>, filterFn: facetFilter },
    { accessorKey: "status", meta: { label: "Status" }, header: "Status", cell: ({ row }) => { const m = runStatus[row.original.status] ?? runStatus.not_started; return <Badge variant={m.variant} dot>{m.label}</Badge> }, filterFn: facetFilter },
    {
      id: "result",
      accessorFn: (r) => (r.counts.total ? r.counts.passed / r.counts.total : 0),
      meta: { label: "Result" },
      header: ({ column }) => <SortableHeader column={column} title="Result" />,
      cell: ({ row }) => {
        const c = row.original.counts
        const executed = c.passed + c.failed + c.blocked
        return (
          <div className="flex items-center gap-2">
            <SegmentedBar className="w-24" height={5} segments={segs(c).map((s) => ({ label: s.name, value: s.value, color: s.color }))} />
            <span className="text-caption text-muted-foreground tabular-nums">{executed ? `${Math.round((c.passed / executed) * 100)}% pass` : "–"}</span>
          </div>
        )
      },
    },
    { accessorKey: "project", meta: { label: "Project" }, header: "Project", cell: ({ row }) => <span className="font-mono text-caption text-muted-foreground">{row.original.project}</span>, filterFn: facetFilter },
    { accessorKey: "at", meta: { label: "Date" }, header: ({ column }) => <SortableHeader column={column} title="Date" />, cell: ({ row }) => <span className="text-caption whitespace-nowrap text-muted-foreground">{formatDate(row.original.at)}</span> },
    { id: "dl", enableHiding: false, header: () => <span className="sr-only">Download</span>, cell: ({ row }) => <Button size="icon-sm" variant="ghost" aria-label={`Download ${row.original.name}`} onClick={(e) => { e.stopPropagation(); exportCsv(row.original) }}><Download /></Button> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Execution reports" description="Results for every test run, ready to share, print or export. Reports always reflect the latest results." className="pb-0" />

      {runs.length === 0 ? (
        <EmptyState icon={PlayCircle} title="No test runs yet" description="Start a run from a test plan or a regression suite and its report appears here." primaryAction={<Button size="sm" asChild><Link href="/test-plans">Open test plans</Link></Button>} />
      ) : (
        <DataTable
          columns={columns}
          data={runs}
          getRowId={(r) => r.id}
          searchPlaceholder="Search runs…"
          initialSorting={[{ id: "at", desc: true }]}
          facets={[
            { columnId: "status", title: "Status", options: Object.entries(runStatus).map(([v, m]) => ({ value: v, label: m.label })) },
            { columnId: "sourceKind", title: "From", options: Object.entries(sourceLabel).map(([v, label]) => ({ value: v, label })) },
            { columnId: "project", title: "Project", options: projects.map((p) => ({ value: p.key, label: p.name })) },
          ]}
          onRowClick={setOpen}
          bulkActions={[{ label: "Download CSV", icon: Download, onClick: (rows, clear) => { rows.forEach(exportCsv); clear() } }]}
        />
      )}

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent className="sm:max-w-xl">
          {open && <ReportPreview key={open.id} run={open} />}
          {open && (
            <SheetFooter>
              <Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(`${window.location.origin}/analytics/reports?open=${open.id}`); toast.success("Share link copied") } catch { toast.error("Couldn’t access the clipboard") } }}><Link2 /> Copy link</Button>
              <Button variant="outline" onClick={() => window.print()}><Printer /> Print / PDF</Button>
              <Button onClick={() => exportCsv(open)}><Download /> CSV</Button>
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function ReportPreview({ run }: { run: RunRow }) {
  const [report, setReport] = React.useState<Report | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let live = true
    runReport(run.id).then((r) => {
      if (!live) return
      if (r.ok) setReport(r.data)
      else setError(r.error.message)
    })
    return () => { live = false }
  }, [run.id])

  const c = run.counts
  const executed = c.passed + c.failed + c.blocked + c.skipped
  const failed = report?.executions.filter((e) => e.status === "FAILED" || e.status === "BLOCKED") ?? []
  const defects = report?.executions.reduce((a, e) => a + e.defects, 0)
  const m = runStatus[run.status] ?? runStatus.not_started

  return (
    <>
      <SheetHeader>
        <div className="flex items-center gap-2"><EntityKey>{run.project}</EntityKey><Badge variant={m.variant} dot>{m.label}</Badge></div>
        <SheetTitle>{run.name}</SheetTitle>
        <SheetDescription>
          {sourceLabel[run.sourceKind]}: {run.source}{run.environment ? ` · ${run.environment}` : ""}{run.build ? ` · build ${run.build}` : ""} · {formatDate(run.at)}
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-5 overflow-y-auto px-5">
        <div className="grid grid-cols-3 gap-2">
          {[["Executed", `${executed}/${c.total}`], ["Pass rate", c.passed + c.failed + c.blocked ? `${Math.round((c.passed / (c.passed + c.failed + c.blocked)) * 100)}%` : "–"], ["Defects raised", defects ?? "…"]].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-border p-3"><div className="text-caption text-muted-foreground">{k}</div><div className="mt-0.5 font-heading text-heading-3 tabular-nums">{v}</div></div>
          ))}
        </div>
        <div className="flex items-center gap-6 rounded-lg border border-border p-4">
          <DonutChart size={120} thickness={12} data={segs(c).filter((s) => s.value > 0)} centerValue={`${c.total ? Math.round((executed / c.total) * 100) : 0}%`} centerLabel="done" />
          <Legend className="flex-col items-start gap-2" items={segs(c).map((s) => ({ label: s.name, color: s.color, value: s.value }))} />
        </div>
        <div>
          <div className="mb-2 text-micro text-subtle-foreground uppercase">Failed and blocked tests</div>
          {error && <p className="text-body-sm text-danger-foreground">{error}</p>}
          {!report && !error ? (
            <Skeleton className="h-24" />
          ) : (
            <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
              {failed.length ? failed.map((e) => (
                <Link key={e.id} href={`/test-cases/${e.caseKey}`} className="flex items-center gap-3 px-3 py-2.5 text-body-sm hover:bg-accent/40">
                  <EntityKey>{e.caseKey}</EntityKey><span className="flex-1 truncate">{e.title}</span>
                  {e.durationSec != null && <span className="text-caption text-subtle-foreground tabular-nums">{formatDuration(e.durationSec)}</span>}
                  <RunStatusBadge status={e.status.toLowerCase() as RunStatusKey} />
                </Link>
              )) : <div className="p-4 text-center text-body-sm text-muted-foreground">No failed or blocked tests.</div>}
            </div>
          )}
        </div>
        {run.status !== "completed" && <p className="text-caption text-muted-foreground">This run is still open, so the numbers will change as tests finish.</p>}
      </div>
    </>
  )
}
