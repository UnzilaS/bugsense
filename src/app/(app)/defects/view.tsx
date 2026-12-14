"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { motion, LayoutGroup } from "motion/react"
import { toast } from "sonner"
import { Plus, List, Columns3, UserPlus, CheckCircle2, Trash2, Sparkles, MoreHorizontal, ArrowRightLeft, Bug } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PageHeader, StatCard } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { EntityKey, SeverityBadge, DefectStatusBadge, PriorityLabel, defectStatusMeta, StatusDot, priorityOrder, type DefectStatusKey } from "@/components/patterns/status"
import { DataTable, SortableHeader, selectColumn, facetFilter, TableHint } from "@/components/data-table/data-table"
import { CreateDefectDialog } from "@/components/patterns/entity-forms"
import { useQueryFlag } from "@/hooks/use-query-flag"
import { PersonAvatar, useWorkspace } from "@/components/shell/workspace"
import { useServerState } from "@/hooks/use-server-state"
import { call } from "@/lib/action-client"
import { deleteDefectAction, updateDefectAction } from "@/modules/defects/actions"
import type { Defect } from "../_data/types"

const sevOrder = { blocker: 0, critical: 1, major: 2, minor: 3, trivial: 4 }
const boardColumns: DefectStatusKey[] = ["new", "triaged", "in_progress", "in_review", "resolved", "ready_for_retest"]
const closedStatuses: DefectStatusKey[] = ["verified", "closed", "wont_fix", "duplicate"]
const cap = (s: string) => s[0].toUpperCase() + s.slice(1).replace("_", " ")

export function DefectsView({ initial }: { initial: Defect[] }) {
  const router = useRouter()
  const { projects, me } = useWorkspace()
  const [data, setData] = useServerState(initial)
  const [view, setView] = React.useState<"list" | "board">("list")
  const [createOpen, setCreateOpen] = React.useState(false)
  const [newFlag, setNewFlag] = useQueryFlag("new")
  const [dragging, setDragging] = React.useState<string | null>(null)
  const [overCol, setOverCol] = React.useState<string | null>(null)
  const [confirm, confirmDialog] = useConfirm()

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (newFlag) { setCreateOpen(true); setNewFlag(null) }
  }, [newFlag, setNewFlag])

  const patch = async (rows: Defect[], change: Partial<Defect>, input: Record<string, unknown>, success: (n: number) => string) => {
    const before = data
    const keys = rows.map((r) => r.key)
    setData((d) => d.map((x) => (keys.includes(x.key) ? { ...x, ...change } : x)))
    const results = await Promise.all(rows.map((r) => call(updateDefectAction({ projectKey: r.project, key: r.key, ...input }))))
    const ok = results.filter(Boolean).length
    if (ok < rows.length) setData(before)
    if (ok) toast.success(success(ok))
    router.refresh()
  }
  const move = (keys: string[], status: DefectStatusKey) => {
    const rows = data.filter((d) => keys.includes(d.key) && d.status !== status)
    if (!rows.length) return
    return patch(rows, { status }, { status: status.toUpperCase() }, (n) => `${n === 1 ? rows[0].key : `${n} defects`} moved to ${defectStatusMeta[status].label}`)
  }

  const open = data.filter((d) => !closedStatuses.includes(d.status))
  const critical = open.filter((d) => d.severity === "critical" || d.severity === "blocker").length
  const avgAge = Math.round(open.reduce((a, d) => a + d.ageDays, 0) / Math.max(1, open.length))

  const columns: ColumnDef<Defect, unknown>[] = [
    selectColumn<Defect>(),
    { accessorKey: "key", meta: { label: "ID" }, header: ({ column }) => <SortableHeader column={column} title="ID" />, cell: ({ row }) => <EntityKey>{row.original.key}</EntityKey>, size: 100 },
    {
      accessorKey: "title",
      meta: { label: "Title" },
      header: ({ column }) => <SortableHeader column={column} title="Title" />,
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-2">
          <span className="line-clamp-1 font-medium text-foreground">{row.original.title}</span>
          {row.original.aiDuplicateOf && <Badge variant="warning" className="shrink-0"><Sparkles /> Possible duplicate</Badge>}
        </div>
      ),
    },
    {
      accessorKey: "severity",
      meta: { label: "Severity" },
      header: ({ column }) => <SortableHeader column={column} title="Severity" />,
      cell: ({ row }) => <SeverityBadge severity={row.original.severity} />,
      sortingFn: (a, b) => sevOrder[a.original.severity] - sevOrder[b.original.severity],
      filterFn: facetFilter,
    },
    {
      accessorKey: "priority",
      meta: { label: "Priority" },
      header: ({ column }) => <SortableHeader column={column} title="Priority" />,
      cell: ({ row }) => <PriorityLabel priority={row.original.priority} />,
      sortingFn: (a, b) => priorityOrder[a.original.priority] - priorityOrder[b.original.priority],
      filterFn: facetFilter,
    },
    { accessorKey: "status", meta: { label: "Status" }, header: ({ column }) => <SortableHeader column={column} title="Status" />, cell: ({ row }) => <DefectStatusBadge status={row.original.status} />, filterFn: facetFilter },
    { accessorKey: "project", meta: { label: "Project" }, header: "Project", cell: ({ row }) => <span className="font-mono text-caption text-muted-foreground">{row.original.project}</span>, filterFn: facetFilter },
    { accessorKey: "environment", meta: { label: "Environment" }, header: "Environment", cell: ({ row }) => <span className="text-muted-foreground">{row.original.environment}</span> },
    { accessorKey: "ageDays", meta: { label: "Age" }, header: ({ column }) => <SortableHeader column={column} title="Age" />, cell: ({ row }) => <span className={cn("tabular-nums", row.original.ageDays > 30 ? "text-danger-foreground" : "text-muted-foreground")}>{row.original.ageDays}d</span>, size: 60 },
    { accessorKey: "assignee", meta: { label: "Assignee" }, header: "Assignee", cell: ({ row }) => (row.original.assignee ? <PersonAvatar id={row.original.assignee} /> : <span className="text-caption text-subtle-foreground">None</span>), size: 60 },
    {
      id: "actions",
      enableHiding: false,
      size: 40,
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon-sm" variant="ghost" aria-label={`Actions for ${row.original.key}`} onClick={(e) => e.stopPropagation()}><MoreHorizontal /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuLabel>Move to</DropdownMenuLabel>
            {(Object.keys(defectStatusMeta) as DefectStatusKey[]).filter((s) => s !== row.original.status).map((s) => (
              <DropdownMenuItem key={s} onSelect={() => move([row.original.key], s)}><StatusDot tone={defectStatusMeta[s].tone} /> {defectStatusMeta[s].label}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Defects"
        description="Every issue found in testing, triaged and tracked to resolution."
        actions={
          <>
            <Tabs value={view} onValueChange={(v) => setView(v as "list" | "board")}>
              <TabsList className="h-7">
                <TabsTrigger value="list" className="text-caption"><List /> List</TabsTrigger>
                <TabsTrigger value="board" className="text-caption"><Columns3 /> Board</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button size="sm" onClick={() => setCreateOpen(true)}><Plus /> Report defect</Button>
          </>
        }
        className="pb-0"
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Open defects" value={open.length} icon={Bug} color="var(--danger)" />
        <StatCard index={1} label="Critical open" value={critical} icon={Bug} color="var(--danger)" />
        <StatCard index={2} label="Average age" value={avgAge} unit="days" icon={Bug} color="var(--warning)" />
        <StatCard index={3} label="Awaiting retest" value={data.filter((d) => d.status === "resolved" || d.status === "ready_for_retest").length} icon={CheckCircle2} color="var(--success)" />
      </div>

      {view === "list" ? (
        <DataTable
          columns={columns}
          data={data}
          getRowId={(r) => r.key}
          searchPlaceholder="Search defects…"
          initialVisibility={{ environment: false }}
          initialSorting={[{ id: "severity", desc: false }]}
          toolbarActions={<TableHint />}
          facets={[
            { columnId: "severity", title: "Severity", options: ["blocker", "critical", "major", "minor", "trivial"].map((v) => ({ value: v, label: cap(v) })) },
            { columnId: "status", title: "Status", options: (Object.keys(defectStatusMeta) as DefectStatusKey[]).map((v) => ({ value: v, label: defectStatusMeta[v].label })) },
            { columnId: "priority", title: "Priority", options: ["critical", "high", "medium", "low"].map((v) => ({ value: v, label: cap(v) })) },
            { columnId: "project", title: "Project", options: projects.map((p) => ({ value: p.key, label: p.name })) },
          ]}
          onRowClick={(r) => router.push(`/defects/${r.key}`)}
          bulkActions={[
            { label: "Assign to me", icon: UserPlus, onClick: (r, clear) => { patch(r, { assignee: me.id }, { assigneeId: me.id }, (n) => `${n} defect${n > 1 ? "s" : ""} assigned to you`); clear() } },
            { label: "Resolve", icon: CheckCircle2, onClick: (r, clear) => { move(r.map((x) => x.key), "resolved"); clear() } },
            { label: "Triage", icon: ArrowRightLeft, onClick: (r, clear) => { move(r.map((x) => x.key), "triaged"); clear() } },
            {
              label: "Delete",
              icon: Trash2,
              destructive: true,
              onClick: (r, clear) =>
                confirm({
                  title: `Delete ${r.length} defects?`,
                  description: "Deleted defects are removed from reports and linked runs. Prefer closing them as “won’t fix”.",
                  destructive: true,
                  confirmLabel: "Delete",
                  onConfirm: async () => {
                    clear()
                    const results = await Promise.all(r.map((x) => call(deleteDefectAction({ projectKey: x.project, key: x.key }))))
                    const ok = results.filter(Boolean).length
                    if (ok) {
                      const keys = r.map((x) => x.key)
                      setData((d) => d.filter((x) => !keys.includes(x.key)))
                      toast.success(`${ok} defect${ok > 1 ? "s" : ""} deleted`)
                      router.refresh()
                    }
                  },
                }),
            },
          ]}
        />
      ) : (
        <LayoutGroup>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {boardColumns.map((col) => {
              const items = data.filter((d) => d.status === col || (col === "new" && d.status === "reopened"))
              return (
                <div
                  key={col}
                  onDragOver={(e) => { e.preventDefault(); setOverCol(col) }}
                  onDragLeave={() => setOverCol((c) => (c === col ? null : c))}
                  onDrop={() => {
                    if (dragging) move([dragging], col)
                    setDragging(null)
                    setOverCol(null)
                  }}
                  className={cn(
                    "flex w-72 shrink-0 flex-col gap-2 rounded-xl border border-border bg-card/50 p-2 transition-colors",
                    overCol === col && "border-primary/50 bg-primary/[0.04]"
                  )}
                  aria-label={`${defectStatusMeta[col].label} column`}
                >
                  <div className="flex items-center gap-2 px-1.5 py-1">
                    <StatusDot tone={defectStatusMeta[col].tone} />
                    <span className="text-body-sm font-medium text-foreground">{defectStatusMeta[col].label}</span>
                    <span className="font-mono text-caption text-muted-foreground">{items.length}</span>
                    <Button size="icon-xs" variant="ghost" className="ml-auto" aria-label={`Add to ${defectStatusMeta[col].label}`} onClick={() => setCreateOpen(true)}><Plus /></Button>
                  </div>
                  <div className="flex min-h-24 flex-col gap-2">
                    {items.map((d) => (
                      <motion.div
                        layout
                        layoutId={d.key}
                        key={d.key}
                        draggable
                        onDragStart={() => setDragging(d.key)}
                        onDragEnd={() => setDragging(null)}
                        onClick={() => router.push(`/defects/${d.key}`)}
                        onKeyDown={(e) => e.key === "Enter" && router.push(`/defects/${d.key}`)}
                        tabIndex={0}
                        role="button"
                        aria-label={`${d.key} ${d.title}`}
                        className={cn(
                          "group flex cursor-grab flex-col gap-2 rounded-lg border border-border bg-card p-3 shadow-card outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring/50 active:cursor-grabbing",
                          dragging === d.key && "opacity-50"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <EntityKey>{d.key}</EntityKey>
                          <span className="ml-auto text-caption text-subtle-foreground">{timeAgo(d.createdAt)}</span>
                        </div>
                        <span className="line-clamp-2 text-body-sm font-medium text-foreground">{d.title}</span>
                        <div className="flex items-center gap-1.5">
                          <SeverityBadge severity={d.severity} />
                          <PriorityLabel priority={d.priority} hideLabel />
                          {d.aiDuplicateOf && <Badge variant="warning"><Sparkles /> Dup?</Badge>}
                          {d.assignee && <span className="ml-auto"><PersonAvatar id={d.assignee} size="xs" /></span>}
                        </div>
                      </motion.div>
                    ))}
                    {items.length === 0 && <div className="grid h-24 place-items-center rounded-lg border border-dashed border-border text-caption text-subtle-foreground">Drop here</div>}
                  </div>
                </div>
              )
            })}
          </div>
          <p className="text-caption text-subtle-foreground">Drag cards between columns, or open a card and change its status from the workflow buttons.</p>
        </LayoutGroup>
      )}

      <CreateDefectDialog open={createOpen} onOpenChange={setCreateOpen} />
      {confirmDialog}
    </div>
  )
}
