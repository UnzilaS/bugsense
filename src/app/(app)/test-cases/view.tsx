"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import {
  Plus,
  Sparkles,
  Upload,
  Folder,
  FolderOpen,
  Play,
  Trash2,
  UserPlus,
  ClipboardList,
  MoreHorizontal,
  Copy,
  ExternalLink,
  Pencil,
  Bot,
  FlaskConical,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo, formatDuration } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageHeader, UserAvatar } from "@/components/patterns/primitives"
import { useConfirm, useSimulatedLoading, EmptyState } from "@/components/patterns/feedback"
import { EntityKey, PriorityLabel, RunStatusBadge, AutomationLabel, priorityOrder } from "@/components/patterns/status"
import { DataTable, SortableHeader, selectColumn, facetFilter, TableHint } from "@/components/data-table/data-table"
import { CreateTestCaseDialog } from "@/components/patterns/entity-forms"
import { useQueryFlag } from "@/hooks/use-query-flag"
import { testCases as seed, testPlans, userById, type TestCase } from "@/mocks/data"

const cap = (s: string) => s[0].toUpperCase() + s.slice(1).replace("_", " ")

export function TestCasesView() {
  const router = useRouter()
  const loading = useSimulatedLoading()
  const [data, setData] = React.useState(seed)
  const [folder, setFolder] = React.useState<string>("all")
  const [preview, setPreview] = React.useState<TestCase | null>(null)
  const [newFlag, setNewFlag] = useQueryFlag("new")
  const [createOpen, setCreateOpen] = React.useState(false)
  const [importOpen, setImportOpen] = React.useState(false)
  const [planFor, setPlanFor] = React.useState<{ rows: TestCase[]; clear: () => void } | null>(null)
  const [plan, setPlan] = React.useState(testPlans[0].key)
  const [confirm, confirmDialog] = useConfirm()

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (newFlag) { setCreateOpen(true); setNewFlag(null) }
  }, [newFlag, setNewFlag])

  // "c" creates a case
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key === "c" && !e.metaKey && !e.ctrlKey && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !document.querySelector("[role=dialog]")) {
        e.preventDefault()
        setCreateOpen(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const folders = React.useMemo(() => {
    const m = new Map<string, number>()
    data.forEach((c) => m.set(c.folder, (m.get(c.folder) ?? 0) + 1))
    return Array.from(m.entries()).sort()
  }, [data])

  const rows = folder === "all" ? data : data.filter((c) => c.folder === folder)

  const remove = (keys: string[]) => {
    const removed = data.filter((c) => keys.includes(c.key))
    setData((d) => d.filter((c) => !keys.includes(c.key)))
    toast.success(`${keys.length} test case${keys.length > 1 ? "s" : ""} deleted`, {
      action: { label: "Undo", onClick: () => setData((d) => [...removed, ...d]) },
    })
  }

  const columns: ColumnDef<TestCase, unknown>[] = [
    selectColumn<TestCase>(),
    {
      accessorKey: "key",
      meta: { label: "ID" },
      header: ({ column }) => <SortableHeader column={column} title="ID" />,
      cell: ({ row }) => <EntityKey>{row.original.key}</EntityKey>,
      size: 110,
    },
    {
      accessorKey: "title",
      meta: { label: "Title" },
      header: ({ column }) => <SortableHeader column={column} title="Title" />,
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-2">
          <span className="line-clamp-1 font-medium text-foreground">{row.original.title}</span>
          {row.original.source === "ai" && (
            <Badge variant="default" className="shrink-0 px-1"><Sparkles />AI</Badge>
          )}
          {row.original.flaky && <Badge variant="warning" className="shrink-0">Flaky</Badge>}
        </div>
      ),
    },
    {
      accessorKey: "type",
      meta: { label: "Type" },
      header: ({ column }) => <SortableHeader column={column} title="Type" />,
      cell: ({ row }) => <span className="text-muted-foreground capitalize">{row.original.type}</span>,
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
    {
      accessorKey: "automation",
      meta: { label: "Automation" },
      header: "Automation",
      cell: ({ row }) => <AutomationLabel value={row.original.automation} />,
      filterFn: facetFilter,
    },
    {
      accessorKey: "lastRun",
      meta: { label: "Last run" },
      header: ({ column }) => <SortableHeader column={column} title="Last run" />,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <RunStatusBadge status={row.original.lastRun} />
          <span className="hidden text-caption text-subtle-foreground 2xl:inline">{timeAgo(row.original.lastRunAt)}</span>
        </div>
      ),
      filterFn: facetFilter,
    },
    {
      accessorKey: "owner",
      meta: { label: "Owner" },
      header: "Owner",
      cell: ({ row }) => <UserAvatar user={userById(row.original.owner)} />,
      size: 60,
    },
    {
      id: "actions",
      enableHiding: false,
      size: 40,
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon-sm" variant="ghost" aria-label={`Actions for ${row.original.key}`} onClick={(e) => e.stopPropagation()} className="opacity-60 group-hover/row:opacity-100">
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onSelect={() => router.push(`/test-cases/${row.original.key}`)}><ExternalLink /> Open</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push(`/test-execution?case=${row.original.key}`)}><Play /> Run now</DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                const copy = { ...row.original, key: `${row.original.project}-TC-${300 + data.length}`, title: `${row.original.title} (copy)` }
                setData((d) => [copy, ...d])
                toast.success(`Duplicated as ${copy.key}`)
              }}
            >
              <Copy /> Duplicate
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() =>
                confirm({
                  title: `Delete ${row.original.key}?`,
                  description: "The case and its versions are removed. Past run results stay in reports.",
                  destructive: true,
                  confirmLabel: "Delete",
                  onConfirm: () => remove([row.original.key]),
                })
              }
            >
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Test Cases"
        description="The repository of every manual and automated case across your projects."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}><Upload /> Import</Button>
            <Button variant="soft" size="sm" onClick={() => router.push("/ai/studio")}><Sparkles /> Generate with AI</Button>
            <Button size="sm" onClick={() => setCreateOpen(true)}><Plus /> New test case</Button>
          </>
        }
        className="pb-0"
      />

      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Folders" className="flex flex-col gap-0.5 lg:sticky lg:top-20 lg:self-start">
          <div className="mb-1 px-2 text-micro text-subtle-foreground uppercase">Folders</div>
          {[["all", data.length] as const, ...folders].map(([name, count]) => {
            const active = folder === name
            const Icon = active ? FolderOpen : Folder
            return (
              <button
                key={name}
                onClick={() => setFolder(name)}
                aria-current={active || undefined}
                className={cn(
                  "flex h-8 items-center gap-2 rounded-md px-2 text-left text-body-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
                  active && "bg-accent text-foreground"
                )}
              >
                <Icon className={cn("size-4", active && "text-primary")} />
                <span className="flex-1 truncate">{name === "all" ? "All test cases" : name}</span>
                <span className="font-mono text-caption tabular-nums">{count}</span>
              </button>
            )
          })}
          <Button
            variant="ghost"
            size="sm"
            className="mt-1 justify-start text-muted-foreground"
            onClick={() => toast("Folder creation", { description: "Folders become editable when the repository API lands." })}
          >
            <Plus /> New folder
          </Button>
        </nav>

        <DataTable
          loading={loading}
          columns={columns}
          data={rows}
          getRowId={(r) => r.key}
          searchPlaceholder="Search by ID, title or module…"
          initialVisibility={{ type: false }}
          facets={[
            { columnId: "priority", title: "Priority", options: ["critical", "high", "medium", "low"].map((v) => ({ value: v, label: cap(v) })) },
            { columnId: "lastRun", title: "Last run", options: ["passed", "failed", "blocked", "skipped", "untested"].map((v) => ({ value: v, label: cap(v) })) },
            { columnId: "automation", title: "Automation", options: [{ value: "manual", label: "Manual" }, { value: "automated", label: "Automated", icon: Bot }, { value: "to_automate", label: "To automate" }] },
            { columnId: "type", title: "Type", options: ["functional", "negative", "boundary", "security", "performance", "accessibility", "usability"].map((v) => ({ value: v, label: cap(v) })) },
          ]}
          toolbarActions={<TableHint />}
          onRowClick={setPreview}
          emptyState={
            <EmptyState
              compact
              className="border-0"
              icon={FlaskConical}
              title="No test cases here"
              description="This folder is empty or nothing matches your filters."
              primaryAction={<Button size="sm" onClick={() => setCreateOpen(true)}><Plus /> New test case</Button>}
            />
          }
          bulkActions={[
            { label: "Add to plan", icon: ClipboardList, onClick: (r, clear) => setPlanFor({ rows: r, clear }) },
            { label: "Run", icon: Play, onClick: (r, clear) => { toast.success(`${r.length} cases queued for execution`); clear() } },
            {
              label: "Assign",
              icon: UserPlus,
              onClick: (r, clear) => {
                setData((d) => d.map((c) => (r.some((x) => x.key === c.key) ? { ...c, owner: "u2" } : c)))
                toast.success(`${r.length} cases assigned to Arjun Patel`)
                clear()
              },
            },
            {
              label: "Delete",
              icon: Trash2,
              destructive: true,
              onClick: (r, clear) =>
                confirm({
                  title: `Delete ${r.length} test cases?`,
                  description: "Cases and their versions are removed from the repository. Run history stays in reports.",
                  destructive: true,
                  typeToConfirm: r.length > 5 ? "delete" : undefined,
                  confirmLabel: `Delete ${r.length}`,
                  onConfirm: () => {
                    remove(r.map((x) => x.key))
                    clear()
                  },
                }),
            },
          ]}
        />
      </div>

      {/* Preview drawer */}
      <Sheet open={!!preview} onOpenChange={(v) => !v && setPreview(null)}>
        <SheetContent className="sm:max-w-xl">
          {preview && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-2">
                  <EntityKey>{preview.key}</EntityKey>
                  <Badge variant="outline">v{preview.version}</Badge>
                  {preview.source === "ai" && <Badge variant="default"><Sparkles /> AI generated</Badge>}
                </div>
                <SheetTitle>{preview.title}</SheetTitle>
                <SheetDescription>
                  {preview.module} · {preview.folder} · linked to <span className="font-mono">{preview.requirement}</span>
                </SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-5 overflow-y-auto px-5">
                <dl className="grid grid-cols-2 gap-4 text-body-sm">
                  <div><dt className="mb-1 text-caption text-muted-foreground">Priority</dt><dd><PriorityLabel priority={preview.priority} /></dd></div>
                  <div><dt className="mb-1 text-caption text-muted-foreground">Last run</dt><dd><RunStatusBadge status={preview.lastRun} /></dd></div>
                  <div><dt className="mb-1 text-caption text-muted-foreground">Automation</dt><dd><AutomationLabel value={preview.automation} /></dd></div>
                  <div><dt className="mb-1 text-caption text-muted-foreground">Avg. duration</dt><dd>{formatDuration(preview.avgDuration)}</dd></div>
                  <div><dt className="mb-1 text-caption text-muted-foreground">Owner</dt><dd><UserAvatar user={userById(preview.owner)} showName /></dd></div>
                  <div><dt className="mb-1 text-caption text-muted-foreground">Tags</dt><dd className="flex gap-1">{preview.tags.map((t) => <Badge key={t} variant="neutral">{t}</Badge>)}</dd></div>
                </dl>
                <div>
                  <div className="mb-2 text-micro text-subtle-foreground uppercase">Preconditions</div>
                  <p className="text-body-sm text-foreground/90">{preview.preconditions}</p>
                </div>
                <div>
                  <div className="mb-2 text-micro text-subtle-foreground uppercase">Steps</div>
                  <ol className="flex flex-col divide-y divide-border rounded-lg border border-border">
                    {preview.steps.map((s, i) => (
                      <li key={i} className="grid grid-cols-[24px_1fr] gap-2 p-3 text-body-sm">
                        <span className="font-mono text-caption text-muted-foreground">{i + 1}</span>
                        <div className="flex flex-col gap-1">
                          <span className="text-foreground">{s.action}</span>
                          <span className="text-caption text-muted-foreground">Expected: {s.expected}</span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
              <SheetFooter>
                <Button variant="outline" onClick={() => router.push(`/test-cases/${preview.key}`)}><Pencil /> Open full page</Button>
                <Button onClick={() => router.push(`/test-execution?case=${preview.key}`)}><Play /> Run</Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      <CreateTestCaseDialog open={createOpen} onOpenChange={setCreateOpen} />

      {/* Add to plan */}
      <Dialog open={!!planFor} onOpenChange={(v) => !v && setPlanFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add {planFor?.rows.length} cases to a test plan</DialogTitle>
            <DialogDescription>Cases are added as untested runs in the plan&apos;s current cycle.</DialogDescription>
          </DialogHeader>
          <Select value={plan} onValueChange={setPlan}>
            <SelectTrigger className="w-full" aria-label="Test plan"><SelectValue /></SelectTrigger>
            <SelectContent>
              {testPlans.filter((p) => p.status !== "archived").map((p) => (
                <SelectItem key={p.key} value={p.key}><span className="font-mono text-caption text-muted-foreground">{p.key}</span> {p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPlanFor(null)}>Cancel</Button>
            <Button
              onClick={() => {
                toast.success(`${planFor?.rows.length} cases added to ${testPlans.find((p) => p.key === plan)?.name}`)
                planFor?.clear()
                setPlanFor(null)
              }}
            >
              Add to plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import test cases</DialogTitle>
            <DialogDescription>Upload a CSV or a TestRail / Zephyr export. You’ll map columns before anything is created.</DialogDescription>
          </DialogHeader>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border-strong bg-elevated/30 px-6 py-10 text-center transition-colors hover:border-primary/60 hover:bg-primary/[0.04] focus-within:ring-2 focus-within:ring-ring/50">
            <Upload className="size-5 text-primary" />
            <span className="text-body-sm font-medium text-foreground">Drop a file or click to browse</span>
            <span className="text-caption text-muted-foreground">CSV, XLSX or XML · up to 20 MB</span>
            <input
              type="file"
              accept=".csv,.xlsx,.xml"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) {
                  toast.success(`${f.name} ready for column mapping`, { description: "Mapping opens when the import API is available." })
                  setImportOpen(false)
                }
              }}
            />
          </label>
          <div className="flex items-center justify-between text-caption text-muted-foreground">
            <span>Need a template?</span>
            <Button size="xs" variant="link" onClick={() => toast.success("Template downloaded", { description: "bugsense-test-cases-template.csv" })}>Download CSV template</Button>
          </div>
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </div>
  )
}
