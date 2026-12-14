"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Bookmark, Pin, PinOff, Search, MoreHorizontal, Copy, Trash2, Share2, Sparkles, Wand2, Tag } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PageHeader, UserAvatar } from "@/components/patterns/primitives"
import { EmptyState, useConfirm, useSimulatedLoading, CardSkeleton } from "@/components/patterns/feedback"
import { savedResults as seed, userById, type SavedResult } from "@/mocks/data"
import { aiKindLabel } from "../history/view"

export function AiSavedView() {
  const router = useRouter()
  const loading = useSimulatedLoading()
  const [data, setData] = React.useState(seed)
  const [q, setQ] = React.useState("")
  const [kind, setKind] = React.useState("all")
  const [tag, setTag] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState<SavedResult | null>(null)
  const [confirm, confirmDialog] = useConfirm()

  const tags = Array.from(new Set(data.flatMap((s) => s.tags)))
  const list = data
    .filter((s) => (kind === "all" || s.kind === kind) && (!tag || s.tags.includes(tag)) && (s.title + s.summary).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at.localeCompare(a.at))

  const pin = (s: SavedResult) => {
    setData((d) => d.map((x) => (x.id === s.id ? { ...x, pinned: !x.pinned } : x)))
    toast(s.pinned ? "Unpinned" : "Pinned to top")
  }
  const copy = async (s: SavedResult) => {
    const md = `# ${s.title}\n\n${s.summary}\n\nTags: ${s.tags.join(", ")}`
    try {
      await navigator.clipboard.writeText(md)
      toast.success("Copied as Markdown")
    } catch {
      toast.error("Couldn't access the clipboard")
    }
  }
  const remove = (s: SavedResult) =>
    confirm({
      title: `Delete “${s.title}”?`,
      description: "This removes the saved result for everyone in the workspace.",
      destructive: true,
      confirmLabel: "Delete",
      onConfirm: () => { setData((d) => d.filter((x) => x.id !== s.id)); setOpen(null); toast.success("Saved result deleted", { action: { label: "Undo", onClick: () => setData((d) => [...d, s]) } }) },
    })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={<span className="inline-flex items-center gap-1.5 text-primary"><Sparkles className="size-3" /> AI</span>}
        title="Saved AI results"
        description="Reusable outputs your team kept: edge-case matrices, risk reports and review notes."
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
        <div className="flex flex-wrap items-center gap-1.5">
          <Tag className="size-3.5 text-subtle-foreground" />
          {tags.map((t) => (
            <button key={t} onClick={() => setTag((x) => (x === t ? null : t))} aria-pressed={tag === t} className={cn("rounded-full border px-2 py-0.5 font-mono text-caption outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", tag === t ? "border-primary/50 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
              #{t}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <CardSkeleton key={i} />)}</div>
      ) : list.length === 0 ? (
        <EmptyState icon={Bookmark} title="No saved results" description="Save useful AI output from the studio or history to reuse it later." primaryAction={<Button size="sm" onClick={() => router.push("/ai/studio")}>Open studio</Button>} secondaryAction={<Button size="sm" variant="ghost" onClick={() => { setQ(""); setKind("all"); setTag(null) }}>Clear filters</Button>} />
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
                  <Badge variant="default">{aiKindLabel[s.kind]}</Badge>
                  <div className="flex items-center">
                    <Button size="icon-sm" variant="ghost" aria-label={s.pinned ? "Unpin" : "Pin"} aria-pressed={s.pinned} onClick={() => pin(s)}>
                      {s.pinned ? <Pin className="fill-primary text-primary" /> : <Pin />}
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`Actions for ${s.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => copy(s)}><Copy /> Copy as Markdown</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => toast.success("Link copied", { description: "Anyone in the workspace can open it." })}><Share2 /> Copy link</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => pin(s)}>{s.pinned ? <PinOff /> : <Pin />} {s.pinned ? "Unpin" : "Pin"}</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => remove(s)}><Trash2 /> Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                <button onClick={() => setOpen(s)} className="flex flex-col gap-1.5 text-left outline-none focus-visible:underline">
                  <h3 className="text-heading-4">{s.title}</h3>
                  <p className="line-clamp-3 text-body-sm text-muted-foreground">{s.summary}</p>
                </button>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3 text-caption text-muted-foreground">
                  <span className="flex items-center gap-2"><UserAvatar user={userById(s.savedBy)} size="xs" /> {timeAgo(s.at)}</span>
                  <span className="flex items-center gap-2"><span className="font-mono">{s.project}</span>·<span className="tabular-nums">{s.items} items</span></span>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="sm:max-w-lg">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.title}</DialogTitle>
                <DialogDescription>{aiKindLabel[open.kind]} · {open.project} · saved by {userById(open.savedBy).name} {timeAgo(open.at)}</DialogDescription>
              </DialogHeader>
              <p className="text-body-sm text-foreground/90">{open.summary}</p>
              <ol className="flex flex-col gap-1.5">
                {Array.from({ length: Math.min(open.items, 5) }, (_, i) => (
                  <li key={i} className="flex gap-2 rounded-md border border-border p-2 text-body-sm">
                    <span className="font-mono text-caption text-subtle-foreground">{i + 1}</span>
                    <span>{["Issuer timeout during challenge", "Challenge cancelled by cardholder", "Frictionless flow with exemption", "Duplicate authentication attempt", "Expired card during challenge"][i]}</span>
                  </li>
                ))}
                {open.items > 5 && <li className="px-2 text-caption text-muted-foreground">and {open.items - 5} more</li>}
              </ol>
              <div className="flex flex-wrap gap-1.5">{open.tags.map((t) => <Badge key={t} variant="neutral" className="font-mono">#{t}</Badge>)}</div>
              <DialogFooter>
                <Button variant="outline" onClick={() => copy(open)}><Copy /> Copy</Button>
                <Button onClick={() => { toast.success(`${open.items} items added to ${open.project} as draft cases`); setOpen(null) }}>Add to project</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </div>
  )
}
