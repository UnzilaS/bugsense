"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import { Plus, Sparkles, CheckCircle2, Trash2, Wand2, ExternalLink } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageHeader, Field } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { EntityKey, PriorityLabel, priorityOrder, RunStatusBadge, type RunStatusKey } from "@/components/patterns/status"
import { RadialProgress } from "@/components/charts/charts"
import { DataTable, SortableHeader, selectColumn, facetFilter, TableHint } from "@/components/data-table/data-table"
import { useQueryFlag } from "@/hooks/use-query-flag"
import { PersonAvatar, usePeople, useWorkspace } from "@/components/shell/workspace"
import { useServerState } from "@/hooks/use-server-state"
import { call } from "@/lib/action-client"
import { createRequirementAction, deleteRequirementAction, updateRequirementAction } from "@/modules/requirements/actions"
import { requestGenerationAction } from "@/modules/ai/actions"
import { requirementDetail } from "../_data/details"
import { upper } from "../_data/keys"
import type { Requirement } from "../_data/types"

type Detail = Extract<Awaited<ReturnType<typeof requirementDetail>>, { ok: true }>["data"]

const statusMeta = {
  draft: { label: "Draft", variant: "neutral" },
  in_review: { label: "In review", variant: "info" },
  approved: { label: "Approved", variant: "success" },
  implemented: { label: "Implemented", variant: "default" },
  deprecated: { label: "Deprecated", variant: "neutral" },
} as const
const cap = (s: string) => s[0].toUpperCase() + s.slice(1).replace("_", " ")

function CoverageBar({ value }: { value: number }) {
  const color = value === 100 ? "var(--success)" : value >= 50 ? "var(--info)" : value > 0 ? "var(--warning)" : "var(--danger)"
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full" style={{ width: `${Math.max(value, 3)}%`, background: color }} />
      </div>
      <span className={cn("w-9 text-caption tabular-nums", value === 0 ? "text-danger-foreground" : "text-muted-foreground")}>{value}%</span>
    </div>
  )
}

export function RequirementsView({ initial }: { initial: Requirement[] }) {
  const router = useRouter()
  const userById = usePeople()
  const { projects } = useWorkspace()
  const [data, setData] = useServerState(initial)
  const [saving, setSaving] = React.useState(false)
  const [openKey, setOpenKey] = useQueryFlag("open")
  const [createOpen, setCreateOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const [form, setForm] = React.useState({ title: "", project: projects[0]?.key ?? "", priority: "medium", criteria: "" })
  const [formError, setFormError] = React.useState<string>()

  const selected = data.find((r) => r.key === openKey) ?? null
  const [detail, setDetail] = React.useState<{ key: string; data: Detail | null; error?: string } | null>(null)
  React.useEffect(() => {
    if (!openKey) return
    let live = true
    requirementDetail(openKey).then((res) => {
      if (live) setDetail(res.ok ? { key: openKey, data: res.data } : { key: openKey, data: null, error: res.error.message })
    })
    return () => {
      live = false
    }
  }, [openKey])
  const shown = detail && detail.key === selected?.key ? detail : null
  const linked = shown?.data?.testCases ?? []
  const criteria = shown?.data?.criteria ?? []

  const setStatus = async (rows: Requirement[], status: Requirement["status"]) => {
    const before = data
    setData((d) => d.map((x) => (rows.some((y) => y.key === x.key) ? { ...x, status } : x)))
    const results = await Promise.all(rows.map((r) => call(updateRequirementAction({ projectKey: r.project, key: r.key, status: upper(status) }))))
    const ok = results.filter(Boolean).length
    if (ok < rows.length) setData(before)
    if (ok) {
      toast.success(ok > 1 ? `${ok} requirements ${statusMeta[status].label.toLowerCase()}` : `${rows[0].key} ${statusMeta[status].label.toLowerCase()}`)
      router.refresh()
    }
  }
  const remove = async (rows: Requirement[]) => {
    const results = await Promise.all(rows.map((r) => call(deleteRequirementAction({ projectKey: r.project, key: r.key }))))
    const ok = results.filter(Boolean).length
    if (ok) {
      const keys = rows.map((r) => r.key)
      setData((d) => d.filter((x) => !keys.includes(x.key)))
      toast.success(`${ok} requirement${ok > 1 ? "s" : ""} deleted`)
      router.refresh()
    }
  }
  const create = async () => {
    if (form.title.trim().length < 3) return setFormError("Use at least 3 characters.")
    if (!form.project) return setFormError("Pick a project first.")
    setSaving(true)
    const res = await call(
      createRequirementAction({ projectKey: form.project, title: form.title.trim(), priority: upper(form.priority), acceptanceCriteria: form.criteria.split("\n").map((s) => s.trim()).filter(Boolean) }),
      { success: (d: { key: string }) => `${d.key} created` }
    )
    setSaving(false)
    if (!res) return
    setForm({ title: "", project: form.project, priority: "medium", criteria: "" })
    setCreateOpen(false)
    router.refresh()
  }
  const generate = async (rows: Requirement[]) => {
    const results = await Promise.all(
      rows.map((r) => call(requestGenerationAction({ projectKey: r.project, kind: "TEST_CASES", requirementKey: r.key, title: `Test cases for ${r.key}` })))
    )
    const ok = results.filter(Boolean).length
    if (ok)
      toast.success(`${ok} generation${ok > 1 ? "s" : ""} queued`, {
        description: "Drafts appear in AI history for review once the AI worker has run.",
        action: { label: "Open history", onClick: () => router.push("/ai/history") },
      })
  }
  const columns: ColumnDef<Requirement, unknown>[] = [
    selectColumn<Requirement>(),
    { accessorKey: "key", meta: { label: "ID" }, header: ({ column }) => <SortableHeader column={column} title="ID" />, cell: ({ row }) => <EntityKey>{row.original.key}</EntityKey>, size: 100 },
    { accessorKey: "title", meta: { label: "Title" }, header: ({ column }) => <SortableHeader column={column} title="Title" />, cell: ({ row }) => <span className="line-clamp-1 font-medium text-foreground">{row.original.title}</span> },
    { accessorKey: "type", meta: { label: "Type" }, header: "Type", cell: ({ row }) => <span className="text-muted-foreground capitalize">{row.original.type.replace("_", " ")}</span>, filterFn: facetFilter },
    { accessorKey: "priority", meta: { label: "Priority" }, header: ({ column }) => <SortableHeader column={column} title="Priority" />, cell: ({ row }) => <PriorityLabel priority={row.original.priority} />, sortingFn: (a, b) => priorityOrder[a.original.priority] - priorityOrder[b.original.priority], filterFn: facetFilter },
    { accessorKey: "status", meta: { label: "Status" }, header: "Status", cell: ({ row }) => <Badge variant={statusMeta[row.original.status].variant}>{statusMeta[row.original.status].label}</Badge>, filterFn: facetFilter },
    { accessorKey: "coverage", meta: { label: "Coverage" }, header: ({ column }) => <SortableHeader column={column} title="Coverage" />, cell: ({ row }) => <CoverageBar value={row.original.coverage} /> },
    { accessorKey: "linkedCases", meta: { label: "Cases" }, header: ({ column }) => <SortableHeader column={column} title="Cases" />, cell: ({ row }) => <span className="text-muted-foreground tabular-nums">{row.original.linkedCases}</span>, size: 60 },
    { accessorKey: "project", meta: { label: "Project" }, header: "Project", cell: ({ row }) => <span className="font-mono text-caption text-muted-foreground">{row.original.project}</span>, filterFn: facetFilter },
    { accessorKey: "owner", meta: { label: "Owner" }, header: "Owner", cell: ({ row }) => <PersonAvatar id={row.original.owner} />, size: 60 },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Requirements"
        description="User stories and acceptance criteria, traced to the tests that cover them."
        actions={
          <>
            <Button size="sm" onClick={() => setCreateOpen(true)}><Plus /> New requirement</Button>
          </>
        }
        className="pb-0"
      />

      <DataTable
        columns={columns}
        data={data}
        getRowId={(r) => r.key}
        searchPlaceholder="Search requirements…"
        initialVisibility={{ type: false }}
        toolbarActions={<TableHint />}
        facets={[
          { columnId: "status", title: "Status", options: Object.entries(statusMeta).map(([v, m]) => ({ value: v, label: m.label })) },
          { columnId: "priority", title: "Priority", options: ["critical", "high", "medium", "low"].map((v) => ({ value: v, label: cap(v) })) },
          { columnId: "project", title: "Project", options: projects.map((p) => ({ value: p.key, label: p.name })) },
        ]}
        onRowClick={(r) => setOpenKey(r.key)}
        bulkActions={[
          { label: "Generate tests", icon: Sparkles, onClick: (r, clear) => { generate(r); clear() } },
          { label: "Approve", icon: CheckCircle2, onClick: (r, clear) => { setStatus(r, "approved"); clear() } },
          {
            label: "Delete",
            icon: Trash2,
            destructive: true,
            onClick: (r, clear) =>
              confirm({
                title: `Delete ${r.length} requirements?`,
                description: "Linked test cases are kept but lose their traceability link.",
                destructive: true,
                confirmLabel: "Delete",
                onConfirm: () => { clear(); return remove(r) },
              }),
          },
        ]}
      />

      <Sheet open={!!selected} onOpenChange={(v) => !v && setOpenKey(null)}>
        <SheetContent className="sm:max-w-xl">
          {selected && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2">
                  <EntityKey>{selected.key}</EntityKey>
                  <Badge variant={statusMeta[selected.status].variant}>{statusMeta[selected.status].label}</Badge>
                  <PriorityLabel priority={selected.priority} />
                </div>
                <SheetTitle>{selected.title}</SheetTitle>
                <SheetDescription>{[selected.module, selected.owner && `owned by ${userById(selected.owner).name}`, `updated ${timeAgo(selected.updatedAt)}`].filter(Boolean).join(" · ")}</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-5 overflow-y-auto px-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 rounded-lg border border-border p-3">
                    <RadialProgress value={selected.coverage} size={48} thickness={5} color={selected.coverage === 100 ? "var(--success)" : "var(--warning)"} />
                    <div><div className="text-body-sm font-medium">Coverage</div><div className="text-caption text-muted-foreground">{selected.linkedCases} linked cases</div></div>
                  </div>
                  <div className="flex items-center gap-3 rounded-lg border border-border p-3">
                    <RadialProgress value={selected.aiQuality} size={48} thickness={5} color="var(--primary)" label={selected.aiQuality || "—"} />
                    <div><div className="text-body-sm font-medium">AI clarity score</div><div className="text-caption text-muted-foreground">{!selected.aiQuality ? "Not checked yet" : selected.aiQuality >= 80 ? "Clear and testable" : "Needs detail"}</div></div>
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-micro text-subtle-foreground uppercase">Acceptance criteria</div>
                  <ul className="flex flex-col gap-2">
                    {!shown && <li className="text-body-sm text-muted-foreground">Loading…</li>}
                    {shown?.error && <li className="text-body-sm text-danger-foreground">{shown.error}</li>}
                    {shown?.data && criteria.length === 0 && <li className="text-body-sm text-muted-foreground">No acceptance criteria yet.</li>}
                    {criteria.map((c, i) => (
                      <li key={i} className="flex gap-2 rounded-md border border-border p-2.5 text-body-sm">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-subtle-foreground" />
                        <span className="text-foreground/90">{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {selected.aiQuality > 0 && selected.aiQuality < 80 && (
                  <div className="flex gap-2 rounded-lg border border-primary/30 bg-primary/[0.06] p-3 text-body-sm">
                    <Wand2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span className="text-foreground/90">The AI quality check scored this requirement below 80. Add criteria for error cases and permissions to make it easier to test.</span>
                  </div>
                )}
                <div>
                  <div className="mb-2 text-micro text-subtle-foreground uppercase">Covering test cases</div>
                  {linked.length ? (
                    <div className="flex flex-col gap-1.5">
                      {linked.map((c) => (
                        <Link key={c.key} href={`/test-cases/${c.key}`} className="flex items-center gap-2 rounded-md border border-border p-2 text-body-sm transition-colors hover:border-border-strong">
                          <EntityKey>{c.key}</EntityKey><span className="truncate">{c.title}</span>{c.lastRun && <RunStatusBadge status={c.lastRun as RunStatusKey} className="ml-auto" />}<ExternalLink className={cn("size-3 shrink-0 text-subtle-foreground", !c.lastRun && "ml-auto")} />
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-border p-4 text-center text-body-sm text-muted-foreground">No test cases cover this requirement yet.</div>
                  )}
                </div>
              </div>
              <SheetFooter>
                {selected.status !== "approved" && <Button variant="outline" onClick={() => setStatus([selected], "approved")}>Approve</Button>}
                <Button variant="soft" onClick={() => generate([selected])}><Sparkles /> Generate tests</Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New requirement</DialogTitle>
            <DialogDescription>Write one acceptance criterion per line.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Field label="Title" htmlFor="rq-title" required error={formError}>
              <Input id="rq-title" value={form.title} aria-invalid={!!formError} onChange={(e) => { setForm({ ...form, title: e.target.value }); setFormError(undefined) }} placeholder="As a merchant, I can refund part of a payment" autoFocus />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Project" htmlFor="rq-project">
                <Select value={form.project} onValueChange={(v) => setForm({ ...form, project: v })}>
                  <SelectTrigger id="rq-project" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="Priority" htmlFor="rq-priority">
                <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                  <SelectTrigger id="rq-priority" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{(["critical", "high", "medium", "low"] as const).map((p) => <SelectItem key={p} value={p}><PriorityLabel priority={p} /></SelectItem>)}</SelectContent>
                </Select>
              </Field>
            </div>
            <Field label="Acceptance criteria" htmlFor="rq-criteria" hint="Given / When / Then works well.">
              <Textarea id="rq-criteria" className="min-h-28" value={form.criteria} onChange={(e) => setForm({ ...form, criteria: e.target.value })} />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={create} disabled={saving}>
              {saving ? "Creating…" : "Create requirement"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </div>
  )
}
