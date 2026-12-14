"use client"

import * as React from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import { FileBarChart, Plus, Download, Printer, Trash2, CalendarClock, Mail, Link2 } from "lucide-react"

import { formatDate, formatDuration } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { PageHeader, UserAvatar, Field, SegmentedBar } from "@/components/patterns/primitives"
import { useConfirm, useSimulatedLoading } from "@/components/patterns/feedback"
import { EntityKey, RunStatusBadge } from "@/components/patterns/status"
import { DataTable, SortableHeader, selectColumn, facetFilter } from "@/components/data-table/data-table"
import { DonutChart, Legend } from "@/components/charts/charts"
import { testPlans, executions, userById, type TestPlan } from "@/mocks/data"
import { downloadCsv } from "@/lib/download"

type Report = { id: string; name: string; plan: string; kind: "summary" | "detailed" | "sign_off"; createdBy: string; createdAt: string; status: "ready" | "generating" }
const kindLabel = { summary: "Summary", detailed: "Detailed", sign_off: "Release sign-off" } as const

const seed: Report[] = testPlans.flatMap((p, i) => [
  { id: `RPT-${310 - i * 2}`, name: `${p.name} · ${i % 2 ? "detailed" : "summary"}`, plan: p.key, kind: i % 2 ? "detailed" : "summary", createdBy: p.owner, createdAt: new Date(Date.parse("2026-12-14T09:00:00Z") - i * 86400000 * 1.7).toISOString(), status: "ready" },
  ...(p.status === "completed" || p.status === "archived" ? [{ id: `RPT-${309 - i * 2}`, name: `${p.name} · sign-off`, plan: p.key, kind: "sign_off" as const, createdBy: p.owner, createdAt: p.end, status: "ready" as const }] : []),
])

const planOf = (k: string) => testPlans.find((p) => p.key === k)!
const segs = (p: TestPlan) => [
  { name: "Passed", value: p.passed, color: "var(--success)" },
  { name: "Failed", value: p.failed, color: "var(--danger)" },
  { name: "Blocked", value: p.blocked, color: "var(--warning)" },
  { name: "Untested", value: p.untested, color: "var(--border-strong)" },
]

export function ExecutionReportsView() {
  const loading = useSimulatedLoading()
  const [data, setData] = React.useState(seed)
  const [open, setOpen] = React.useState<Report | null>(null)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [schedules, setSchedules] = React.useState([
    { id: "s1", label: "Weekly quality digest", detail: "Mondays 09:00 · #qa-leads on Slack", on: true },
    { id: "s2", label: "Release sign-off pack", detail: "When a plan completes · email to stakeholders", on: true },
    { id: "s3", label: "Daily failed runs", detail: "Weekdays 18:00 · email to assignees", on: false },
  ])
  const [confirm, confirmDialog] = useConfirm()

  const exportCsv = (r: Report) => {
    const runs = executions.filter((e) => e.plan === r.plan)
    downloadCsv(`${r.id}.csv`, [["run", "case", "title", "status", "environment", "duration_s", "assignee"], ...runs.map((e) => [e.id, e.caseKey, e.title, e.status, e.environment, e.duration, userById(e.assignee).name])])
    toast.success("CSV downloaded", { description: `${r.id}.csv · ${runs.length} runs` })
  }

  const columns: ColumnDef<Report, unknown>[] = [
    selectColumn<Report>(),
    { accessorKey: "id", meta: { label: "ID" }, header: "ID", cell: ({ row }) => <EntityKey>{row.original.id}</EntityKey>, size: 90 },
    { accessorKey: "name", meta: { label: "Report" }, header: ({ column }) => <SortableHeader column={column} title="Report" />, cell: ({ row }) => <span className="font-medium text-foreground">{row.original.name}</span> },
    { accessorKey: "kind", meta: { label: "Type" }, header: "Type", cell: ({ row }) => <Badge variant={row.original.kind === "sign_off" ? "success" : "neutral"}>{kindLabel[row.original.kind]}</Badge>, filterFn: facetFilter },
    {
      id: "result",
      meta: { label: "Result" },
      header: "Result",
      cell: ({ row }) => {
        const p = planOf(row.original.plan)
        return <div className="flex items-center gap-2"><SegmentedBar className="w-24" height={5} segments={segs(p).map((s) => ({ label: s.name, value: s.value, color: s.color }))} /><span className="text-caption text-muted-foreground tabular-nums">{Math.round((p.passed / (p.total || 1)) * 100)}%</span></div>
      },
    },
    { accessorKey: "plan", meta: { label: "Plan" }, header: "Plan", cell: ({ row }) => <span className="font-mono text-caption whitespace-nowrap text-muted-foreground">{row.original.plan}</span>, filterFn: facetFilter },
    { accessorKey: "createdBy", meta: { label: "Author" }, header: "Author", cell: ({ row }) => <UserAvatar user={userById(row.original.createdBy)} /> },
    { accessorKey: "createdAt", meta: { label: "Created" }, header: ({ column }) => <SortableHeader column={column} title="Created" />, cell: ({ row }) => row.original.status === "generating" ? <Badge variant="default" dot className="animate-pulse">Generating</Badge> : <span className="text-caption text-muted-foreground">{formatDate(row.original.createdAt)}</span> },
    { id: "dl", enableHiding: false, header: () => <span className="sr-only">Download</span>, cell: ({ row }) => <Button size="icon-sm" variant="ghost" aria-label={`Download ${row.original.id}`} disabled={row.original.status !== "ready"} onClick={(e) => { e.stopPropagation(); exportCsv(row.original) }}><Download /></Button> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Execution reports" description="Shareable results for each test plan, from quick summaries to release sign-off packs." className="pb-0" actions={<Button size="sm" onClick={() => setCreateOpen(true)}><Plus /> New report</Button>} />

      <div className="flex flex-col gap-4">
        <DataTable
          loading={loading}
          columns={columns}
          data={data}
          getRowId={(r) => r.id}
          searchPlaceholder="Search reports…"
          initialSorting={[{ id: "createdAt", desc: true }]}
          facets={[
            { columnId: "kind", title: "Type", options: Object.entries(kindLabel).map(([v, label]) => ({ value: v, label })) },
            { columnId: "plan", title: "Plan", options: testPlans.map((p) => ({ value: p.key, label: p.name })) },
          ]}
          onRowClick={(r) => r.status === "ready" && setOpen(r)}
          bulkActions={[
            { label: "Download CSV", icon: Download, onClick: (rows, clear) => { rows.forEach(exportCsv); clear() } },
            { label: "Delete", icon: Trash2, destructive: true, onClick: (rows, clear) => confirm({ title: `Delete ${rows.length} report${rows.length > 1 ? "s" : ""}?`, description: "Shared links to these reports stop working.", destructive: true, confirmLabel: "Delete", onConfirm: () => { const ids = rows.map((r) => r.id); setData((d) => d.filter((x) => !ids.includes(x.id))); clear(); toast.success("Reports deleted") } }) },
          ]}
        />
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><CalendarClock className="size-4" /> Scheduled reports</CardTitle>
            <CardDescription>Sent automatically to your team</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            {schedules.map((s) => (
              <label key={s.id} className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
                <span className="flex flex-col gap-0.5"><span className="text-body-sm font-medium">{s.label}</span><span className="text-caption text-muted-foreground">{s.detail}</span></span>
                <Switch checked={s.on} onCheckedChange={(v) => { setSchedules((x) => x.map((y) => (y.id === s.id ? { ...y, on: v } : y))); toast.success(v ? "Schedule turned on" : "Schedule paused", { description: s.label }) }} />
              </label>
            ))}
          </CardContent>
        </Card>
      </div>

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent className="sm:max-w-xl">
          {open && <ReportPreview report={open} />}
          {open && (
            <SheetFooter>
              <Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(`${window.location.origin}/analytics/reports?open=${open.id}`); toast.success("Share link copied") } catch { toast.error("Couldn't access the clipboard") } }}><Link2 /> Copy link</Button>
              <Button variant="outline" onClick={() => window.print()}><Printer /> Print / PDF</Button>
              <Button onClick={() => exportCsv(open)}><Download /> CSV</Button>
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>

      <CreateReportDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreate={(r, email) => {
          setData((d) => [{ ...r, status: "generating" }, ...d])
          setTimeout(() => {
            setData((d) => d.map((x) => (x.id === r.id ? { ...x, status: "ready" } : x)))
            toast.success(`${r.id} is ready`, { description: email ? "A copy was emailed to you." : undefined, action: { label: "Open", onClick: () => setOpen({ ...r, status: "ready" }) } })
          }, 1800)
        }}
        nextId={`RPT-${320 + data.length}`}
      />
      {confirmDialog}
    </div>
  )
}

function ReportPreview({ report }: { report: Report }) {
  const p = planOf(report.plan)
  const runs = executions.filter((e) => e.plan === p.key)
  const failed = runs.filter((r) => r.status === "failed" || r.status === "blocked")
  const executed = p.total - p.untested
  return (
    <>
      <SheetHeader>
        <div className="flex items-center gap-2"><EntityKey>{report.id}</EntityKey><Badge variant="neutral">{kindLabel[report.kind]}</Badge></div>
        <SheetTitle>{p.name}</SheetTitle>
        <SheetDescription>Release {p.release} · {formatDate(p.start)} to {formatDate(p.end)} · {p.environments.join(", ")}</SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-5 overflow-y-auto px-5">
        <div className="grid grid-cols-3 gap-2">
          {[["Executed", `${executed}/${p.total}`], ["Pass rate", `${Math.round((p.passed / (executed || 1)) * 100)}%`], ["Defects raised", runs.reduce((a, r) => a + r.defects, 0)]].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-border p-3"><div className="text-caption text-muted-foreground">{k}</div><div className="mt-0.5 font-heading text-heading-3 tabular-nums">{v}</div></div>
          ))}
        </div>
        <div className="flex items-center gap-6 rounded-lg border border-border p-4">
          <DonutChart size={120} thickness={12} data={segs(p)} centerValue={`${Math.round((executed / (p.total || 1)) * 100)}%`} centerLabel="done" />
          <Legend className="flex-col items-start gap-2" items={segs(p).map((s) => ({ label: s.name, color: s.color, value: s.value }))} />
        </div>
        <div>
          <div className="mb-2 text-micro text-subtle-foreground uppercase">Failed and blocked runs</div>
          <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
            {failed.length ? failed.map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-3 py-2.5 text-body-sm">
                <EntityKey>{r.caseKey}</EntityKey><span className="flex-1 truncate">{r.title}</span><span className="text-caption text-subtle-foreground tabular-nums">{formatDuration(r.duration)}</span><RunStatusBadge status={r.status} />
              </div>
            )) : <div className="p-4 text-center text-body-sm text-muted-foreground">No failed or blocked runs.</div>}
          </div>
        </div>
        {report.kind === "sign_off" && (
          <div className="rounded-lg border border-success/30 bg-success/8 p-3 text-body-sm">Signed off by {userById(p.owner).name} on {formatDate(p.end)}. All critical cases passed; {p.failed} minor failures accepted as known issues.</div>
        )}
      </div>
    </>
  )
}

function CreateReportDialog({ open, onOpenChange, onCreate, nextId }: { open: boolean; onOpenChange: (v: boolean) => void; onCreate: (r: Report, email: boolean) => void; nextId: string }) {
  const [plan, setPlan] = React.useState(testPlans[0].key)
  const [kind, setKind] = React.useState<Report["kind"]>("summary")
  const [sections, setSections] = React.useState({ overview: true, failures: true, defects: true, coverage: false, environments: false })
  const [email, setEmail] = React.useState(false)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><FileBarChart className="size-4 text-primary" /> New execution report</DialogTitle>
          <DialogDescription>Reports are snapshots. Re-generate to include newer runs.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Test plan" htmlFor="rp-plan">
            <Select value={plan} onValueChange={setPlan}>
              <SelectTrigger id="rp-plan" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{testPlans.map((p) => <SelectItem key={p.key} value={p.key}><span className="font-mono text-caption text-muted-foreground">{p.key}</span> {p.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Type" htmlFor="rp-kind">
            <Select value={kind} onValueChange={(v) => setKind(v as Report["kind"])}>
              <SelectTrigger id="rp-kind" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(kindLabel).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Sections">
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(sections) as (keyof typeof sections)[]).map((s) => (
                <label key={s} className="flex items-center gap-2 text-body-sm capitalize"><Checkbox checked={sections[s]} onCheckedChange={(v) => setSections((x) => ({ ...x, [s]: !!v }))} />{s}</label>
              ))}
            </div>
          </Field>
          <label className="flex items-center justify-between gap-3 text-body-sm"><span className="flex items-center gap-2"><Mail className="size-4 text-muted-foreground" /> Email me a copy</span><Switch checked={email} onCheckedChange={setEmail} /></label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={!Object.values(sections).some(Boolean)}
            onClick={() => {
              const p = planOf(plan)
              onCreate({ id: nextId, name: `${p.name} · ${kindLabel[kind].toLowerCase()}`, plan, kind, createdBy: "u1", createdAt: "2026-12-14T09:00:00Z", status: "ready" }, email)
              onOpenChange(false)
            }}
          >
            Generate report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
