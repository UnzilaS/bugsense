"use client"

import * as React from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Plus, MoreHorizontal, CalendarClock, Trash2, Play, Eye, Bug, FileText, Sparkles, CheckCircle2, ArrowUpDown, AlarmClockOff, ListTodo } from "lucide-react"

import { cn } from "@/lib/utils"
import { formatDate } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from "@/components/ui/dropdown-menu"
import { PageHeader, StatCard } from "@/components/patterns/primitives"
import { EmptyState, useConfirm, useSimulatedLoading, TableSkeleton } from "@/components/patterns/feedback"
import { EntityKey, PriorityLabel, priorityOrder } from "@/components/patterns/status"
import { tasks as seed, projects, type Task } from "@/mocks/data"

const NOW = Date.parse("2026-12-14T09:00:00Z")
const DAY = 864e5
const kindMeta = {
  run: { label: "Test run", icon: Play, cls: "text-info bg-info/12" },
  review: { label: "Review", icon: Eye, cls: "text-primary bg-primary/12" },
  defect: { label: "Defect", icon: Bug, cls: "text-danger bg-danger/12" },
  requirement: { label: "Requirement", icon: FileText, cls: "text-success bg-success/12" },
  ai_review: { label: "AI review", icon: Sparkles, cls: "text-primary bg-primary/12" },
} as const

function bucketOf(t: Task) {
  if (t.status === "done") return "Done"
  const d = Math.floor((Date.parse(t.due) - NOW) / DAY)
  if (Date.parse(t.due) < NOW - DAY / 2) return "Overdue"
  if (d <= 0) return "Today"
  if (d <= 6) return "This week"
  return "Later"
}
const buckets = ["Overdue", "Today", "This week", "Later", "Done"] as const

export function TasksView() {
  const loading = useSimulatedLoading()
  const [data, setData] = React.useState(seed)
  const [project, setProject] = React.useState("all")
  const [kind, setKind] = React.useState("all")
  const [sort, setSort] = React.useState<"due" | "priority">("due")
  const [draft, setDraft] = React.useState("")
  const [hideDone, setHideDone] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const inputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "c" && !(e.target as HTMLElement).closest("input,textarea,[contenteditable]") && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        inputRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const list = data
    .filter((t) => (project === "all" || t.project === project) && (kind === "all" || t.kind === kind) && !(hideDone && t.status === "done"))
    .sort((a, b) => (sort === "due" ? a.due.localeCompare(b.due) : priorityOrder[a.priority] - priorityOrder[b.priority]))

  const toggle = (t: Task) => {
    const status = t.status === "done" ? "todo" : "done"
    setData((d) => d.map((x) => (x.id === t.id ? { ...x, status } : x)))
    if (status === "done") toast.success("Task completed", { description: t.title, action: { label: "Undo", onClick: () => setData((d) => d.map((x) => (x.id === t.id ? t : x))) } })
  }
  const snooze = (t: Task, days: number) => {
    setData((d) => d.map((x) => (x.id === t.id ? { ...x, due: new Date(Math.max(Date.parse(x.due), NOW) + days * DAY).toISOString() } : x)))
    toast(`Snoozed ${days === 1 ? "until tomorrow" : `for ${days} days`}`)
  }
  const add = () => {
    const title = draft.trim()
    if (!title) return
    const priority = /!{2}|urgent|critical/i.test(title) ? "critical" : /!/.test(title) ? "high" : "medium"
    const t: Task = { id: `t${Date.now()}`, title: title.replace(/!+/g, "").trim(), kind: "review", ref: "—", href: "/tasks", project: project === "all" ? "PAY" : project, due: new Date(NOW + DAY).toISOString(), priority, status: "todo", estimate: "30m" }
    setData((d) => [t, ...d])
    setDraft("")
    toast.success("Task added", { description: "Due tomorrow. Use ! for high and !! for critical priority." })
  }

  const open = data.filter((t) => t.status !== "done")
  const overdue = open.filter((t) => bucketOf(t) === "Overdue").length

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My tasks" description="Runs, reviews and defects waiting on you, across every project." className="pb-0" actions={<Button size="sm" onClick={() => inputRef.current?.focus()}><Plus /> New task</Button>} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Open" value={open.length} icon={ListTodo} color="var(--primary)" />
        <StatCard index={1} label="Due today" value={open.filter((t) => bucketOf(t) === "Today").length} icon={CalendarClock} color="var(--warning)" />
        <StatCard index={2} label="Overdue" value={overdue} icon={AlarmClockOff} color="var(--danger)" />
        <StatCard index={3} label="Done this week" value={data.filter((t) => t.status === "done").length} icon={CheckCircle2} color="var(--success)" />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-card">
        <form onSubmit={(e) => { e.preventDefault(); add() }} className="flex gap-2">
          <div className="relative flex-1">
            <Plus className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-subtle-foreground" />
            <Input ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a task… (press C anywhere, ! for high priority)" className="pl-8" aria-label="New task" />
          </div>
          <Button type="submit" variant="secondary" disabled={!draft.trim()}>Add</Button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={project} onValueChange={setProject}>
            <SelectTrigger size="sm" className="w-40" aria-label="Project"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All projects</SelectItem>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger size="sm" className="w-36" aria-label="Type"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All types</SelectItem>{Object.entries(kindMeta).map(([k, m]) => <SelectItem key={k} value={k}>{m.label}</SelectItem>)}</SelectContent>
          </Select>
          <Button size="sm" variant="ghost" onClick={() => setSort((s) => (s === "due" ? "priority" : "due"))}><ArrowUpDown /> Sort by {sort === "due" ? "due date" : "priority"}</Button>
          <label className="ml-auto flex items-center gap-2 text-body-sm text-muted-foreground"><Checkbox checked={hideDone} onCheckedChange={(v) => setHideDone(!!v)} /> Hide completed</label>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={4} />
      ) : list.length === 0 ? (
        <EmptyState icon={CheckCircle2} title="Nothing on your plate" description="No tasks match these filters. Enjoy the calm, or clear the filters." secondaryAction={<Button size="sm" variant="outline" onClick={() => { setProject("all"); setKind("all"); setHideDone(false) }}>Clear filters</Button>} />
      ) : (
        buckets.map((b) => {
          const rows = list.filter((t) => bucketOf(t) === b)
          if (!rows.length) return null
          return (
            <section key={b} aria-label={b}>
              <h2 className={cn("mb-2 flex items-center gap-2 px-1 text-body-sm font-medium", b === "Overdue" ? "text-danger-foreground" : "text-foreground")}>
                {b} <span className="text-caption font-normal text-subtle-foreground tabular-nums">{rows.length}</span>
              </h2>
              <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
                <AnimatePresence initial={false}>
                  {rows.map((t) => {
                    const m = kindMeta[t.kind]
                    const done = t.status === "done"
                    return (
                      <motion.div key={t.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className="group flex items-center gap-3 border-b border-border px-4 py-3 last:border-0 hover:bg-accent/30">
                        <Checkbox checked={done} onCheckedChange={() => toggle(t)} aria-label={`Mark "${t.title}" ${done ? "not done" : "done"}`} className="rounded-full" />
                        <span className={cn("grid size-7 shrink-0 place-items-center rounded-md", m.cls)}><m.icon className="size-3.5" /></span>
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <Link href={t.href} className={cn("truncate text-body-sm font-medium hover:underline", done && "text-muted-foreground line-through")}>{t.title}</Link>
                          <div className="flex flex-wrap items-center gap-x-2 text-caption text-muted-foreground">
                            <span>{m.label}</span>·<EntityKey className="text-caption">{t.ref}</EntityKey>·<span>{t.estimate}</span>
                          </div>
                        </div>
                        {t.status === "in_progress" && <Badge variant="info" dot className="hidden sm:inline-flex">In progress</Badge>}
                        <PriorityLabel priority={t.priority} className="hidden w-20 sm:flex" />
                        <span className={cn("hidden w-20 text-right text-caption tabular-nums sm:inline", b === "Overdue" ? "text-danger-foreground" : "text-muted-foreground")}>{formatDate(t.due)}</span>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`Actions for ${t.title}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {!done && (
                              <DropdownMenuItem onSelect={() => { setData((d) => d.map((x) => (x.id === t.id ? { ...x, status: x.status === "in_progress" ? "todo" : "in_progress" } : x))) }}>
                                <Play /> {t.status === "in_progress" ? "Move back to to-do" : "Start working"}
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSub>
                              <DropdownMenuSubTrigger><CalendarClock /> Snooze</DropdownMenuSubTrigger>
                              <DropdownMenuSubContent>
                                <DropdownMenuItem onSelect={() => snooze(t, 1)}>Tomorrow</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => snooze(t, 3)}>In 3 days</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => snooze(t, 7)}>Next week</DropdownMenuItem>
                              </DropdownMenuSubContent>
                            </DropdownMenuSub>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => confirm({ title: "Delete this task?", description: t.title, destructive: true, confirmLabel: "Delete", onConfirm: () => { setData((d) => d.filter((x) => x.id !== t.id)); toast.success("Task deleted") } })}
                            >
                              <Trash2 /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
              </div>
            </section>
          )
        })
      )}
      {confirmDialog}
    </div>
  )
}
