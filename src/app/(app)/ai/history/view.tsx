"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import { Sparkles, RotateCw, Bookmark, BookmarkCheck, Coins, CheckCircle2, Hourglass, Wand2 } from "lucide-react"

import { timeAgo, formatNumber } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { PageHeader, StatCard, SegmentedBar } from "@/components/patterns/primitives"
import { EntityKey } from "@/components/patterns/status"
import { DataTable, SortableHeader, selectColumn, facetFilter, TableHint } from "@/components/data-table/data-table"
import { PersonAvatar, PersonName, useWorkspace } from "@/components/shell/workspace"
import { useServerState } from "@/hooks/use-server-state"
import { call } from "@/lib/action-client"
import { requestGenerationAction, updateGenerationAction } from "@/modules/ai/actions"
import { generationDetail, type GenerationDetail } from "../../_data/details"
import { upper } from "../../_data/keys"
import { aiKindLabel, aiStatusMeta, GenerationOutput, isDraftKind, isWaiting, studioHref, type GenerationRow } from "../_shared"

export { aiKindLabel }

export function AiHistoryView({ initial, tokens, openId }: { initial: GenerationRow[]; tokens: number | null; openId: string | null }) {
  const router = useRouter()
  const { projects } = useWorkspace()
  const [data, setData] = useServerState(initial)
  const [open, setOpen] = React.useState<GenerationRow | null>(() => initial.find((g) => g.id === openId) ?? null)

  const produced = data.reduce((a, g) => a + g.produced, 0)
  const accepted = data.reduce((a, g) => a + g.accepted, 0)

  const rerun = async (rows: GenerationRow[]) => {
    let ok = 0
    for (const g of rows) {
      const d = await generationDetail(g.project, g.id)
      if (!d.ok) { toast.error(d.error.message); continue }
      const res = await call(
        requestGenerationAction({
          projectKey: g.project,
          kind: upper(g.kind),
          title: g.title,
          requirementKey: g.requirement ?? undefined,
          instructions: d.data.input?.instructions ?? undefined,
          count: d.data.input?.count ?? undefined,
        })
      )
      if (res) ok++
    }
    if (ok) {
      toast.success(`${ok} generation${ok > 1 ? "s" : ""} queued`, { description: "Results appear here and in the studio when the AI finishes." })
      router.refresh()
    }
  }

  const toggleSaved = async (g: GenerationRow) => {
    const res = await call(updateGenerationAction({ projectKey: g.project, generationId: g.id, saved: !g.saved }), { success: g.saved ? "Removed from saved results" : "Saved to Saved AI results" })
    if (!res) return
    setData((d) => d.map((x) => (x.id === g.id ? { ...x, saved: !g.saved } : x)))
    setOpen((o) => (o && o.id === g.id ? { ...o, saved: !g.saved } : o))
  }

  const columns: ColumnDef<GenerationRow, unknown>[] = [
    selectColumn<GenerationRow>(),
    {
      accessorKey: "title",
      meta: { label: "Generation" },
      header: ({ column }) => <SortableHeader column={column} title="Generation" />,
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="line-clamp-1 font-medium text-foreground">{row.original.title}</span>
          <span className="font-mono text-caption text-muted-foreground">{row.original.requirement ?? "Free-form input"}</span>
        </div>
      ),
    },
    { accessorKey: "kind", meta: { label: "Type" }, header: "Type", cell: ({ row }) => <Badge variant="neutral">{aiKindLabel[row.original.kind] ?? row.original.kind}</Badge>, filterFn: facetFilter },
    { accessorKey: "status", meta: { label: "Status" }, header: "Status", cell: ({ row }) => { const m = aiStatusMeta[row.original.status] ?? aiStatusMeta.pending; return <Badge variant={m.variant} dot>{m.label}</Badge> }, filterFn: facetFilter },
    {
      id: "acceptance",
      accessorFn: (g) => (g.produced ? g.accepted / g.produced : 0),
      meta: { label: "Accepted" },
      header: ({ column }) => <SortableHeader column={column} title="Accepted" />,
      cell: ({ row }) => {
        const g = row.original
        if (!g.produced) return <span className="text-caption text-subtle-foreground">–</span>
        return (
          <div className="flex items-center gap-2">
            <SegmentedBar className="w-16" height={5} segments={[{ label: "Accepted", value: g.accepted, color: "var(--success)" }, { label: "Not accepted", value: g.produced - g.accepted, color: "var(--border-strong)" }]} />
            <span className="text-caption text-muted-foreground tabular-nums">{g.accepted}/{g.produced}</span>
          </div>
        )
      },
    },
    { accessorKey: "project", meta: { label: "Project" }, header: "Project", cell: ({ row }) => <span className="font-mono text-caption text-muted-foreground">{row.original.project}</span>, filterFn: facetFilter },
    { accessorKey: "by", meta: { label: "By" }, header: "By", cell: ({ row }) => <PersonAvatar id={row.original.by} /> },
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
        <StatCard index={0} label="Generations" value={data.length} icon={Sparkles} color="var(--primary)" />
        <StatCard index={1} label="Acceptance rate" value={produced ? `${Math.round((accepted / produced) * 100)}%` : "–"} icon={CheckCircle2} color="var(--success)" />
        <StatCard index={2} label="Tokens this month" value={tokens == null ? "–" : formatNumber(tokens)} icon={Coins} color="var(--warning)" />
        <StatCard index={3} label="Waiting on AI" value={data.filter((g) => isWaiting(g.status)).length} icon={Hourglass} color="var(--info)" />
      </div>

      <DataTable
        columns={columns}
        data={data}
        getRowId={(r) => r.id}
        searchPlaceholder="Search generations…"
        toolbarActions={<TableHint />}
        initialSorting={[{ id: "at", desc: true }]}
        facets={[
          { columnId: "kind", title: "Type", options: Object.entries(aiKindLabel).map(([v, label]) => ({ value: v, label })) },
          { columnId: "status", title: "Status", options: Object.entries(aiStatusMeta).map(([v, m]) => ({ value: v, label: m.label })) },
          { columnId: "project", title: "Project", options: projects.map((p) => ({ value: p.key, label: p.name })) },
        ]}
        onRowClick={setOpen}
        bulkActions={[{ label: "Re-run", icon: RotateCw, onClick: (rows, clear) => { clear(); rerun(rows) } }]}
      />

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent>
          {open && <GenerationSheet key={open.id} g={open} onRerun={() => { rerun([open]); setOpen(null) }} onToggleSaved={() => toggleSaved(open)} />}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function GenerationSheet({ g, onRerun, onToggleSaved }: { g: GenerationRow; onRerun: () => void; onToggleSaved: () => void }) {
  const router = useRouter()
  const [detail, setDetail] = React.useState<GenerationDetail | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const m = aiStatusMeta[g.status] ?? aiStatusMeta.pending

  React.useEffect(() => {
    let live = true
    generationDetail(g.project, g.id).then((r) => {
      if (!live) return
      if (r.ok) setDetail(r.data)
      else setError(r.error.message)
    })
    return () => { live = false }
  }, [g.project, g.id])

  return (
    <>
      <SheetHeader>
        <div className="flex items-center gap-2"><EntityKey>{g.project}</EntityKey><Badge variant={m.variant} dot>{m.label}</Badge></div>
        <SheetTitle>{g.title}</SheetTitle>
        <SheetDescription>
          {aiKindLabel[g.kind] ?? g.kind}{g.requirement ? ` from ${g.requirement}` : ""} · <PersonName id={g.by} /> · {timeAgo(g.at)}
        </SheetDescription>
      </SheetHeader>
      <div className="flex flex-col gap-4 overflow-y-auto px-5">
        <dl className="grid grid-cols-2 gap-3">
          {[
            ["Produced", g.produced],
            ["Accepted", g.accepted],
            ["Confidence", g.confidence != null ? `${Math.round(g.confidence * 100)}%` : "–"],
            ["Model", g.model ?? "–"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-border p-3">
              <dt className="text-caption text-muted-foreground">{k}</dt>
              <dd className="mt-0.5 truncate font-mono text-body-sm">{v}</dd>
            </div>
          ))}
        </dl>
        {g.status === "failed" && <div className="rounded-lg border border-danger/30 bg-danger/8 p-3 text-body-sm text-danger-foreground">{g.error ?? "The generation failed."}</div>}
        {isWaiting(g.status) && <div className="rounded-lg border border-border bg-muted/40 p-3 text-body-sm text-muted-foreground">Queued for the AI. Results land here when it finishes.</div>}
        {detail?.input?.instructions && (
          <section className="flex flex-col gap-1.5">
            <h3 className="text-body-sm font-medium">Instructions</h3>
            <p className="whitespace-pre-wrap text-body-sm text-muted-foreground">{detail.input.instructions}</p>
          </section>
        )}
        {error && <p className="text-body-sm text-danger-foreground">{error}</p>}
        {!detail && !error && <Skeleton className="h-32" />}
        {detail && !isWaiting(g.status) && (
          <section className="flex flex-col gap-2">
            <h3 className="text-body-sm font-medium">Output</h3>
            {isDraftKind(g.kind) ? (
              <ol className="flex flex-col gap-1.5">
                {(((detail.output as { items?: { title: string; acceptedKey?: string; rejected?: boolean }[] })?.items) ?? []).map((d, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-md border border-border p-2 text-body-sm">
                    <span className="flex-1">{d.title}</span>
                    {d.acceptedKey ? <EntityKey>{d.acceptedKey}</EntityKey> : d.rejected ? <Badge variant="neutral">Rejected</Badge> : <Badge variant="info">To review</Badge>}
                  </li>
                ))}
              </ol>
            ) : (
              <GenerationOutput g={detail} />
            )}
          </section>
        )}
      </div>
      <SheetFooter>
        <Button variant="outline" onClick={onToggleSaved}>{g.saved ? <><BookmarkCheck /> Saved</> : <><Bookmark /> Save</>}</Button>
        <Button variant="outline" onClick={onRerun}><RotateCw /> Re-run</Button>
        <Button onClick={() => router.push(studioHref(g))}>Open in studio</Button>
      </SheetFooter>
    </>
  )
}
