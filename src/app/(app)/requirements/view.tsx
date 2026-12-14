"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import { Plus, Sparkles, Upload, CheckCircle2, Trash2, Wand2, ExternalLink } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageHeader, UserAvatar, Field } from "@/components/patterns/primitives"
import { useConfirm, useSimulatedLoading } from "@/components/patterns/feedback"
import { EntityKey, PriorityLabel, priorityOrder } from "@/components/patterns/status"
import { RadialProgress } from "@/components/charts/charts"
import { DataTable, SortableHeader, selectColumn, facetFilter, TableHint } from "@/components/data-table/data-table"
import { useQueryFlag } from "@/hooks/use-query-flag"
import { requirements as seed, projects, testCases, userById, type Requirement } from "@/mocks/data"

const statusMeta = {
  draft: { label: "Draft", variant: "neutral" },
  in_review: { label: "In review", variant: "info" },
  approved: { label: "Approved", variant: "success" },
  implemented: { label: "Implemented", variant: "default" },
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

export function RequirementsView() {
  const router = useRouter()
  const loading = useSimulatedLoading()
  const [data, setData] = React.useState(seed)
  const [openKey, setOpenKey] = useQueryFlag("open")
  const [createOpen, setCreateOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const [form, setForm] = React.useState({ title: "", project: "PAY", priority: "medium", criteria: "" })
  const [formError, setFormError] = React.useState<string>()

  const selected = data.find((r) => r.key === openKey) ?? null
  const linked = selected ? testCases.filter((c) => c.requirement === selected.key) : []

  const generate = (rows: Requirement[]) => {
    toast.promise(new Promise((r) => setTimeout(r, 1600)), {
      loading: `Generating test cases for ${rows.length} requirement${rows.length > 1 ? "s" : ""}…`,
      success: () => ({ message: `${rows.length * 9} draft cases ready for review`, action: { label: "Review", onClick: () => router.push("/ai/history") } }),
      error: "Generation failed",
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
    { accessorKey: "owner", meta: { label: "Owner" }, header: "Owner", cell: ({ row }) => <UserAvatar user={userById(row.original.owner)} />, size: 60 },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Requirements"
        description="User stories and acceptance criteria, traced to the tests that cover them."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => toast("Import from Jira", { description: "Connect Jira in Integrations to sync epics and stories." , action: { label: "Open", onClick: () => router.push("/integrations") } })}><Upload /> Import</Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}><Plus /> New requirement</Button>
          </>
        }
        className="pb-0"
      />

      <DataTable
        loading={loading}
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
          { label: "Approve", icon: CheckCircle2, onClick: (r, clear) => { setData((d) => d.map((x) => (r.some((y) => y.key === x.key) ? { ...x, status: "approved" } : x))); toast.success(`${r.length} requirements approved`); clear() } },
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
                onConfirm: () => { const k = r.map((x) => x.key); setData((d) => d.filter((x) => !k.includes(x.key))); toast.success(`${r.length} requirements deleted`); clear() },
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
                <SheetDescription>{selected.module} · owned by {userById(selected.owner).name} · updated {timeAgo(selected.updatedAt)}</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-5 overflow-y-auto px-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 rounded-lg border border-border p-3">
                    <RadialProgress value={selected.coverage} size={48} thickness={5} color={selected.coverage === 100 ? "var(--success)" : "var(--warning)"} />
                    <div><div className="text-body-sm font-medium">Coverage</div><div className="text-caption text-muted-foreground">{selected.linkedCases} linked cases</div></div>
                  </div>
                  <div className="flex items-center gap-3 rounded-lg border border-border p-3">
                    <RadialProgress value={selected.aiQuality} size={48} thickness={5} color="var(--primary)" label={selected.aiQuality} />
                    <div><div className="text-body-sm font-medium">AI clarity score</div><div className="text-caption text-muted-foreground">{selected.aiQuality >= 80 ? "Clear and testable" : "Needs detail"}</div></div>
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-micro text-subtle-foreground uppercase">Acceptance criteria</div>
                  <ul className="flex flex-col gap-2">
                    {selected.criteria.map((c, i) => (
                      <li key={i} className="flex gap-2 rounded-md border border-border p-2.5 text-body-sm">
                        <CheckCircle2 className={cn("mt-0.5 size-4 shrink-0", i < Math.round((selected.coverage / 100) * selected.criteria.length) ? "text-success" : "text-subtle-foreground")} />
                        <span className="text-foreground/90">{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {selected.aiQuality < 80 && (
                  <div className="flex gap-2 rounded-lg border border-primary/30 bg-primary/[0.06] p-3 text-body-sm">
                    <Wand2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span className="text-foreground/90">AI suggests adding criteria for error messages and the behaviour when the user lacks permission.</span>
                  </div>
                )}
                <div>
                  <div className="mb-2 text-micro text-subtle-foreground uppercase">Covering test cases</div>
                  {linked.length ? (
                    <div className="flex flex-col gap-1.5">
                      {linked.map((c) => (
                        <Link key={c.key} href={`/test-cases/${c.key}`} className="flex items-center gap-2 rounded-md border border-border p-2 text-body-sm transition-colors hover:border-border-strong">
                          <EntityKey>{c.key}</EntityKey><span className="truncate">{c.title}</span><ExternalLink className="ml-auto size-3 shrink-0 text-subtle-foreground" />
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-border p-4 text-center text-body-sm text-muted-foreground">No test cases cover this requirement yet.</div>
                  )}
                </div>
              </div>
              <SheetFooter>
                <Button variant="outline" onClick={() => { setData((d) => d.map((x) => (x.key === selected.key ? { ...x, status: "approved" } : x))); toast.success(`${selected.key} approved`) }}>Approve</Button>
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
            <DialogDescription>Write one criterion per line. AI checks clarity before you save.</DialogDescription>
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
            <Button
              onClick={() => {
                if (form.title.trim().length < 8) return setFormError("Use at least 8 characters.")
                const key = `${form.project}-R-${130 + data.length}`
                setData((d) => [{ key, project: form.project, title: form.title, type: "story", priority: form.priority as Requirement["priority"], status: "draft", coverage: 0, linkedCases: 0, owner: "u1", module: "General", updatedAt: new Date("2026-12-14T09:00:00Z").toISOString(), aiQuality: 72, criteria: form.criteria.split("\n").filter(Boolean) }, ...d])
                toast.success(`${key} created`, { action: { label: "Generate tests", onClick: () => router.push("/ai/studio") } })
                setForm({ title: "", project: "PAY", priority: "medium", criteria: "" })
                setCreateOpen(false)
              }}
            >
              Create requirement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </div>
  )
}
