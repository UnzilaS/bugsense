"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Bookmark, BookmarkMinus, Pin, PinOff, Search, MoreHorizontal, Copy, Share2, Sparkles, Wand2, Tag } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PageHeader } from "@/components/patterns/primitives"
import { EmptyState } from "@/components/patterns/feedback"
import { PersonAvatar, PersonName } from "@/components/shell/workspace"
import { useServerState } from "@/hooks/use-server-state"
import { call } from "@/lib/action-client"
import { updateGenerationAction } from "@/modules/ai/actions"
import { generationDetail, type GenerationDetail } from "../../_data/details"
import { aiKindLabel, GenerationOutput, isDraftKind, outputSummary, studioHref, type GenerationRow } from "../_shared"

export function AiSavedView({ initial }: { initial: GenerationRow[] }) {
  const router = useRouter()
  const [data, setData] = useServerState(initial)
  const [q, setQ] = React.useState("")
  const [kind, setKind] = React.useState("all")
  const [tag, setTag] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState<GenerationRow | null>(null)

  const tags = Array.from(new Set(data.flatMap((s) => s.tags)))
  const list = data
    .filter((s) => (kind === "all" || s.kind === kind) && (!tag || s.tags.includes(tag)) && `${s.title} ${s.requirement ?? ""}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at.localeCompare(a.at))

  const pin = async (s: GenerationRow) => {
    const res = await call(updateGenerationAction({ projectKey: s.project, generationId: s.id, pinned: !s.pinned }), { success: s.pinned ? "Unpinned" : "Pinned to top" })
    if (res) setData((d) => d.map((x) => (x.id === s.id ? { ...x, pinned: !s.pinned } : x)))
  }
  const unsave = async (s: GenerationRow) => {
    const res = await call(updateGenerationAction({ projectKey: s.project, generationId: s.id, saved: false }))
    if (!res) return
    setData((d) => d.filter((x) => x.id !== s.id))
    setOpen(null)
    toast.success("Removed from saved results", {
      description: "The generation stays in history.",
      action: { label: "Undo", onClick: async () => { if (await call(updateGenerationAction({ projectKey: s.project, generationId: s.id, saved: true }))) setData((d) => [...d, s]) } },
    })
  }
  const copy = async (s: GenerationRow, detail?: GenerationDetail | null) => {
    let d = detail
    if (!d) {
      const r = await generationDetail(s.project, s.id)
      if (!r.ok) return toast.error(r.error.message)
      d = r.data
    }
    const md = [`# ${s.title}`, "", `${aiKindLabel[s.kind] ?? s.kind} · ${s.project}${s.requirement ? ` · ${s.requirement}` : ""}`, "", ...outputSummary(d).map((l) => `- ${l}`), ...(s.tags.length ? ["", `Tags: ${s.tags.join(", ")}`] : [])].join("\n")
    try {
      await navigator.clipboard.writeText(md)
      toast.success("Copied as Markdown")
    } catch {
      toast.error("Couldn’t access the clipboard")
    }
  }
  const copyLink = async (s: GenerationRow) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${studioHref(s)}`)
      toast.success("Link copied", { description: "Anyone in the workspace with access to the project can open it." })
    } catch {
      toast.error("Couldn’t access the clipboard")
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={<span className="inline-flex items-center gap-1.5 text-primary"><Sparkles className="size-3" /> AI</span>}
        title="Saved AI results"
        description="Reusable outputs your team kept: regression scopes, risk reports and review notes."
        className="pb-0"
        actions={<Button size="sm" onClick={() => router.push("/ai/studio")}><Wand2 /> Generate new</Button>}
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search saved results…" className="pl-8" aria-label="Search saved results" />
        </div>
        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger className="md:w-48" aria-label="Type"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All types</SelectItem>{Object.entries(aiKindLabel).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
        </Select>
        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag className="size-3.5 text-subtle-foreground" />
            {tags.map((t) => (
              <button key={t} onClick={() => setTag((x) => (x === t ? null : t))} aria-pressed={tag === t} className={cn("rounded-full border px-2 py-0.5 font-mono text-caption outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", tag === t ? "border-primary/50 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
                #{t}
              </button>
            ))}
          </div>
        )}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title={data.length ? "No saved results match" : "No saved results"}
          description="Save useful AI output from the studio or history to reuse it later."
          primaryAction={<Button size="sm" onClick={() => router.push("/ai/history")}>Open history</Button>}
          secondaryAction={data.length ? <Button size="sm" variant="ghost" onClick={() => { setQ(""); setKind("all"); setTag(null) }}>Clear filters</Button> : undefined}
        />
      ) : (
        <motion.div layout className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {list.map((s) => (
              <motion.article
                key={s.id}
                layout
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-border-strong"
              >
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="default">{aiKindLabel[s.kind] ?? s.kind}</Badge>
                  <div className="flex items-center">
                    <Button size="icon-sm" variant="ghost" aria-label={s.pinned ? "Unpin" : "Pin"} aria-pressed={s.pinned} onClick={() => pin(s)}>
                      <Pin className={cn(s.pinned && "fill-primary text-primary")} />
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`Actions for ${s.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => copy(s)}><Copy /> Copy as Markdown</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => copyLink(s)}><Share2 /> Copy link</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => pin(s)}>{s.pinned ? <PinOff /> : <Pin />} {s.pinned ? "Unpin" : "Pin"}</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => unsave(s)}><BookmarkMinus /> Remove from saved</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                <button onClick={() => setOpen(s)} className="flex flex-col gap-1.5 text-left outline-none focus-visible:underline">
                  <h3 className="text-heading-4">{s.title}</h3>
                  <p className="line-clamp-3 text-body-sm text-muted-foreground">
                    {s.requirement ? `From ${s.requirement}. ` : ""}
                    {s.produced ? `${s.produced} item${s.produced > 1 ? "s" : ""}, ${s.accepted} kept.` : "No items yet."}
                  </p>
                  {s.tags.length > 0 && <div className="flex flex-wrap gap-1">{s.tags.map((t) => <span key={t} className="font-mono text-caption text-subtle-foreground">#{t}</span>)}</div>}
                </button>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3 text-caption text-muted-foreground">
                  <span className="flex items-center gap-2"><PersonAvatar id={s.by} size="xs" /> {timeAgo(s.at)}</span>
                  <span className="flex items-center gap-2"><span className="font-mono">{s.project}</span>·<span className="tabular-nums">{s.produced} items</span></span>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="sm:max-w-lg">{open && <SavedDetail key={open.id} s={open} onCopy={(d) => copy(open, d)} />}</DialogContent>
      </Dialog>
    </div>
  )
}

function SavedDetail({ s, onCopy }: { s: GenerationRow; onCopy: (d: GenerationDetail | null) => void }) {
  const [detail, setDetail] = React.useState<GenerationDetail | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let live = true
    generationDetail(s.project, s.id).then((r) => {
      if (!live) return
      if (r.ok) setDetail(r.data)
      else setError(r.error.message)
    })
    return () => { live = false }
  }, [s.project, s.id])

  const drafts = isDraftKind(s.kind) ? ((detail?.output as { items?: { title: string }[] })?.items ?? []) : []

  return (
    <>
      <DialogHeader>
        <DialogTitle>{s.title}</DialogTitle>
        <DialogDescription>
          {aiKindLabel[s.kind] ?? s.kind} · {s.project} · saved by <PersonName id={s.by} /> {timeAgo(s.at)}
        </DialogDescription>
      </DialogHeader>
      <div className="max-h-[50vh] overflow-y-auto">
        {error && <p className="text-body-sm text-danger-foreground">{error}</p>}
        {!detail && !error && <Skeleton className="h-32" />}
        {detail && (isDraftKind(s.kind) ? (
          <ol className="flex flex-col gap-1.5">
            {drafts.map((d, i) => (
              <li key={i} className="flex gap-2 rounded-md border border-border p-2 text-body-sm">
                <span className="font-mono text-caption text-subtle-foreground">{i + 1}</span>
                <span>{d.title}</span>
              </li>
            ))}
          </ol>
        ) : (
          <GenerationOutput g={detail} />
        ))}
      </div>
      {s.tags.length > 0 && <div className="flex flex-wrap gap-1.5">{s.tags.map((t) => <Badge key={t} variant="neutral" className="font-mono">#{t}</Badge>)}</div>}
      <DialogFooter>
        <Button variant="outline" onClick={() => onCopy(detail)}><Copy /> Copy</Button>
        <Button asChild><Link href={studioHref(s)}>Open in studio</Link></Button>
      </DialogFooter>
    </>
  )
}
