"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import { Sparkles, RotateCw, Bookmark, Trash2, Coins, CheckCircle2, Timer, Wand2 } from "lucide-react"

import { timeAgo, formatNumber } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { PageHeader, StatCard, UserAvatar, SegmentedBar } from "@/components/patterns/primitives"
import { useConfirm, useSimulatedLoading } from "@/components/patterns/feedback"
import { EntityKey } from "@/components/patterns/status"
import { DataTable, SortableHeader, selectColumn, facetFilter, TableHint } from "@/components/data-table/data-table"
import { aiGenerations as seed, projects, userById, type AiGeneration } from "@/mocks/data"

export const aiKindLabel: Record<AiGeneration["kind"], string> = {
  test_cases: "Test cases",
  edge_cases: "Edge cases",
  defect_draft: "Defect report",
  regression_selection: "Regression scope",
  requirement_review: "Requirement review",
  risk_analysis: "Release risk",
}
const statusMeta = {
  completed: { label: "Completed", variant: "success" },
  partially_accepted: { label: "Partly accepted", variant: "info" },
  running: { label: "Running", variant: "default" },
  failed: { label: "Failed", variant: "danger" },
} as const

export function AiHistoryView() {
  const router = useRouter()
  const loading = useSimulatedLoading()
  const [data, setData] = React.useState(seed)
  const [open, setOpen] = React.useState<AiGeneration | null>(null)
  const [confirm, confirmDialog] = useConfirm()

  const totalTokens = data.reduce((a, g) => a + g.tokens, 0)
  const produced = data.reduce((a, g) => a + g.produced, 0)
  const accepted = data.reduce((a, g) => a + g.accepted, 0)

  const rerun = (g: AiGeneration) => {
    setData((d) => d.map((x) => (x.id === g.id ? { ...x, status: "running" } : x)))
    toast(`Re-running ${g.id}`, { description: g.title })
    setTimeout(() => {
      setData((d) => d.map((x) => (x.id === g.id ? { ...x, status: "completed", produced: Math.max(x.produced, 6), at: "2026-12-14T09:00:00Z" } : x)))
      toast.success(`${g.id} finished`, { action: { label: "Review", onClick: () => router.push("/ai/studio") } })
    }, 1800)
  }

  const columns: ColumnDef<AiGeneration, unknown>[] = [
    selectColumn<AiGeneration>(),
    { accessorKey: "id", meta: { label: "ID" }, header: "ID", cell: ({ row }) => <EntityKey>{row.original.id}</EntityKey>, size: 80 },
    {
      accessorKey: "title",
      meta: { label: "Generation" },
      header: ({ column }) => <SortableHeader column={column} title="Generation" />,
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="line-clamp-1 font-medium text-foreground">{row.original.title}</span>
          <span className="font-mono text-caption text-muted-foreground">{row.original.source}</span>
        </div>
      ),
    },
    { accessorKey: "kind", meta: { label: "Type" }, header: "Type", cell: ({ row }) => <Badge variant="neutral">{aiKindLabel[row.original.kind]}</Badge>, filterFn: facetFilter },
    { accessorKey: "status", meta: { label: "Status" }, header: "Status", cell: ({ row }) => <Badge variant={statusMeta[row.original.status].variant} dot>{statusMeta[row.original.status].label}</Badge>, filterFn: facetFilter },
    {
      id: "acceptance",
      accessorFn: (g) => (g.produced ? g.accepted / g.produced : 0),
      meta: { label: "Accepted" },
      header: ({ column }) => <SortableHeader column={column} title="Accepted" />,
      cell: ({ row }) => {
        const g = row.original
        return (
          <div className="flex items-center gap-2">
            <SegmentedBar className="w-16" height={5} segments={[{ label: "Accepted", value: g.accepted, color: "var(--success)" }, { label: "Rejected", value: g.produced - g.accepted, color: "var(--border-strong)" }]} />
            <span className="text-caption text-muted-foreground tabular-nums">{g.accepted}/{g.produced}</span>
          </div>
        )
      },
    },
    { accessorKey: "tokens", meta: { label: "Tokens" }, header: ({ column }) => <SortableHeader column={column} title="Tokens" />, cell: ({ row }) => <span className="text-muted-foreground tabular-nums">{formatNumber(row.original.tokens)}</span> },
    { accessorKey: "project", meta: { label: "Project" }, header: "Project", cell: ({ row }) => <span className="font-mono text-caption text-muted-foreground">{row.original.project}</span>, filterFn: facetFilter },
    { accessorKey: "by", meta: { label: "By" }, header: "By", cell: ({ row }) => <UserAvatar user={userById(row.original.by)} /> },
    { accessorKey: "at", meta: { label: "When" }, header: ({ column }) => <SortableHeader column={column} title="When" />, cell: ({ row }) => <span className="text-caption text-muted-foreground">{timeAgo(row.original.at)}</span> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={<span className="inline-flex items-center gap-1.5 text-primary"><Sparkles className="size-3" /> AI</span>}
        title="Generation history"
        description="Every AI run in this workspace, with what it produced and what your team kept."
        className="pb-0"
        actions={<Button size="sm" onClick={() => router.push("/ai/studio")}><Wand2 /> New generation</Button>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Generations" value={data.length} delta={18} icon={Sparkles} color="var(--primary)" />
        <StatCard index={1} label="Acceptance rate" value={`${Math.round((accepted / (produced || 1)) * 100)}%`} delta={4} icon={CheckCircle2} color="var(--success)" />
        <StatCard index={2} label="Tokens used" value={formatNumber(totalTokens)} icon={Coins} color="var(--warning)" />
        <StatCard index={3} label="Avg. duration" value={`${Math.round(data.reduce((a, g) => a + g.durationSec, 0) / (data.length || 1))}s`} icon={Timer} color="var(--info)" />
      </div>

      <DataTable
        loading={loading}
        columns={columns}
        data={data}
        getRowId={(r) => r.id}
        searchPlaceholder="Search generations…"
        toolbarActions={<TableHint />}
        initialSorting={[{ id: "at", desc: true }]}
        facets={[
          { columnId: "kind", title: "Type", options: Object.entries(aiKindLabel).map(([v, label]) => ({ value: v, label })) },
          { columnId: "status", title: "Status", options: Object.entries(statusMeta).map(([v, m]) => ({ value: v, label: m.label })) },
          { columnId: "project", title: "Project", options: projects.map((p) => ({ value: p.key, label: p.name })) },
        ]}
        onRowClick={setOpen}
        bulkActions={[
          { label: "Re-run", icon: RotateCw, onClick: (rows, clear) => { rows.forEach(rerun); clear() } },
          {
            label: "Delete",
            icon: Trash2,
            destructive: true,
            onClick: (rows, clear) =>
              confirm({
                title: `Delete ${rows.length} generation${rows.length > 1 ? "s" : ""}?`,
                description: "Accepted items stay in your projects. Only the generation record is removed.",
                destructive: true,
                confirmLabel: "Delete",
                onConfirm: () => { const ids = rows.map((r) => r.id); setData((d) => d.filter((x) => !ids.includes(x.id))); clear(); toast.success("Deleted") },
              }),
          },
        ]}
      />

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent>
          {open && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2"><EntityKey>{open.id}</EntityKey><Badge variant={statusMeta[open.status].variant} dot>{statusMeta[open.status].label}</Badge></div>
                <SheetTitle>{open.title}</SheetTitle>
                <SheetDescription>{aiKindLabel[open.kind]} from {open.source} · {userById(open.by).name} · {timeAgo(open.at)}</SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-4 overflow-y-auto px-5">
                <dl className="grid grid-cols-2 gap-3">
                  {[
                    ["Produced", open.produced],
                    ["Accepted", open.accepted],
                    ["Confidence", open.confidence ? `${Math.round(open.confidence * 100)}%` : "–"],
                    ["Duration", `${open.durationSec}s`],
                    ["Tokens", formatNumber(open.tokens)],
                    ["Model", open.model],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-border p-3">
                      <dt className="text-caption text-muted-foreground">{k}</dt>
                      <dd className="mt-0.5 truncate font-mono text-body-sm">{v}</dd>
                    </div>
                  ))}
                </dl>
                {open.status === "failed" && (
                  <div className="rounded-lg border border-danger/30 bg-danger/8 p-3 text-body-sm text-danger-foreground">The requirement had no acceptance criteria, so there was nothing to test against. Add criteria and re-run.</div>
                )}
              </div>
              <SheetFooter>
                <Button variant="outline" onClick={() => { toast.success("Saved to Saved AI Results"); }}><Bookmark /> Save</Button>
                <Button variant="outline" onClick={() => { rerun(open); setOpen(null) }}><RotateCw /> Re-run</Button>
                <Button onClick={() => router.push("/ai/studio")}>Open in studio</Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
      {confirmDialog}
    </div>
  )
}
