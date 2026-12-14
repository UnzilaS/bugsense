"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Plus, Play, MoreHorizontal, Copy, Archive, CalendarRange, Server, ClipboardList, Search, Sparkles, Trash2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { formatDate, formatDuration } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PageHeader, SegmentedBar, UserAvatar, Field, StatCard } from "@/components/patterns/primitives"
import { EmptyState, useConfirm, useSimulatedLoading, CardSkeleton } from "@/components/patterns/feedback"
import { EntityKey, RunStatusBadge } from "@/components/patterns/status"
import { DonutChart, Legend } from "@/components/charts/charts"
import { testPlans as seed, projects, executions, userById, type TestPlan } from "@/mocks/data"
import { useQueryFlag } from "@/hooks/use-query-flag"

const statusVariant = { draft: "neutral", active: "info", completed: "success", archived: "outline" } as const
const pct = (p: TestPlan) => (p.total ? Math.round(((p.total - p.untested) / p.total) * 100) : 0)
const passPct = (p: TestPlan) => {
  const run = p.passed + p.failed + p.blocked
  return run ? Math.round((p.passed / run) * 100) : 0
}
const segs = (p: TestPlan) => [
  { label: "Passed", value: p.passed, color: "var(--success)" },
  { label: "Failed", value: p.failed, color: "var(--danger)" },
  { label: "Blocked", value: p.blocked, color: "var(--warning)" },
  { label: "Untested", value: p.untested, color: "var(--border-strong)" },
]

export function TestPlansView() {
  const router = useRouter()
  const loading = useSimulatedLoading()
  const [data, setData] = React.useState(seed)
  const [tab, setTab] = React.useState("open")
  const [q, setQ] = React.useState("")
  const [project, setProject] = React.useState("all")
  const [openKey, setOpenKey] = useQueryFlag("open")
  const [createOpen, setCreateOpen] = useQueryFlag("new")
  const [confirm, confirmDialog] = useConfirm()

  const filtered = data.filter(
    (p) =>
      (tab === "all" || (tab === "open" ? p.status === "active" || p.status === "draft" : p.status === tab)) &&
      (project === "all" || p.project === project) &&
      (p.name + p.key + p.release).toLowerCase().includes(q.toLowerCase())
  )
  const selected = data.find((p) => p.key === openKey) ?? null
  const active = data.filter((p) => p.status === "active")
  const totalLeft = active.reduce((a, p) => a + p.untested, 0)

  const duplicate = (p: TestPlan) => {
    const key = `${p.project}-P-${40 + data.length}`
    setData((d) => [{ ...p, key, name: `${p.name} (copy)`, status: "draft", passed: 0, failed: 0, blocked: 0, untested: p.total }, ...d])
    toast.success(`Duplicated as ${key}`, { description: "All runs reset to untested." })
  }
  const archive = (p: TestPlan) =>
    confirm({
      title: `Archive ${p.name}?`,
      description: "Archived plans are read-only. Results stay in reports.",
      confirmLabel: "Archive",
      onConfirm: () => {
        setData((d) => d.map((x) => (x.key === p.key ? { ...x, status: "archived" } : x)))
        toast.success(`${p.key} archived`, { action: { label: "Undo", onClick: () => setData((d) => d.map((x) => (x.key === p.key ? p : x))) } })
      },
    })
  const remove = (p: TestPlan) =>
    confirm({
      title: `Delete ${p.name}?`,
      description: `This permanently deletes ${p.total} run records. Test cases are kept.`,
      destructive: true,
      typeToConfirm: p.key,
      confirmLabel: "Delete plan",
      onConfirm: () => { setData((d) => d.filter((x) => x.key !== p.key)); setOpenKey(null); toast.success(`${p.key} deleted`) },
    })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Test plans"
        description="Group test cases into release cycles, assign testers and track sign-off."
        actions={<Button size="sm" onClick={() => setCreateOpen("1")}><Plus /> New plan</Button>}
        className="pb-0"
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Active plans" value={active.length} icon={ClipboardList} color="var(--info)" />
        <StatCard index={1} label="Runs remaining" value={totalLeft} icon={Play} color="var(--primary)" />
        <StatCard index={2} label="Avg. pass rate" value={`${Math.round(active.reduce((a, p) => a + passPct(p), 0) / (active.length || 1))}%`} icon={Sparkles} color="var(--success)" />
        <StatCard index={3} label="Due this week" value={active.filter((p) => new Date(p.end).getTime() - Date.parse("2026-12-14T09:00:00Z") < 7 * 864e5).length} icon={CalendarRange} color="var(--warning)" />
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="open">Open</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search plans…" className="w-56 pl-8" aria-label="Search plans" />
          </div>
          <Select value={project} onValueChange={setProject}>
            <SelectTrigger className="w-40" aria-label="Project"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              {projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3">{[0, 1, 2].map((i) => <CardSkeleton key={i} />)}</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No plans match"
          description="Try another tab or project, or create a plan for the next release."
          primaryAction={<Button size="sm" onClick={() => setCreateOpen("1")}><Plus /> New plan</Button>}
          secondaryAction={<Button size="sm" variant="ghost" onClick={() => { setQ(""); setProject("all"); setTab("all") }}>Clear filters</Button>}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {filtered.map((p, i) => (
              <motion.div
                key={p.key}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { delay: i * 0.03 } }}
                exit={{ opacity: 0, height: 0 }}
                role="button"
                tabIndex={0}
                onClick={() => setOpenKey(p.key)}
                onKeyDown={(e) => e.key === "Enter" && setOpenKey(p.key)}
                className="group grid cursor-pointer items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-card outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring/50 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.4fr)_180px]"
              >
                <div className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <EntityKey>{p.key}</EntityKey>
                    <Badge variant={statusVariant[p.status]} className="capitalize">{p.status}</Badge>
                  </div>
                  <div className="truncate text-body font-medium text-foreground">{p.name}</div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><CalendarRange className="size-3" />{formatDate(p.start)} to {formatDate(p.end)}</span>
                    <span className="inline-flex items-center gap-1"><Server className="size-3" />{p.environments.join(", ")}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-caption text-muted-foreground">
                    <span><span className="font-medium text-foreground tabular-nums">{pct(p)}%</span> executed</span>
                    <span className="tabular-nums">{p.passed} passed · {p.failed} failed · {p.blocked} blocked</span>
                  </div>
                  <SegmentedBar segments={segs(p)} />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <UserAvatar user={userById(p.owner)} />
                  {(p.status === "active" || p.status === "draft") && (
                    <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); router.push(`/test-execution?plan=${p.key}`) }}>
                      <Play /> {p.status === "draft" ? "Start" : "Continue"}
                    </Button>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                      <Button size="icon-sm" variant="ghost" aria-label={`Actions for ${p.name}`}><MoreHorizontal /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenuItem onSelect={() => setOpenKey(p.key)}><ClipboardList /> Open details</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => duplicate(p)}><Copy /> Duplicate</DropdownMenuItem>
                      {p.status !== "archived" && <DropdownMenuItem onSelect={() => archive(p)}><Archive /> Archive</DropdownMenuItem>}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => remove(p)}><Trash2 /> Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      <PlanSheet plan={selected} onClose={() => setOpenKey(null)} onStart={(p) => router.push(`/test-execution?plan=${p.key}`)} onArchive={archive} />
      <CreatePlanDialog
        open={!!createOpen}
        onOpenChange={(v) => setCreateOpen(v ? "1" : null)}
        onCreate={(p) => { setData((d) => [p, ...d]); setTab("open"); toast.success(`${p.key} created`, { action: { label: "Open", onClick: () => setOpenKey(p.key) } }) }}
        count={data.length}
      />
      {confirmDialog}
    </div>
  )
}

function PlanSheet({ plan, onClose, onStart, onArchive }: { plan: TestPlan | null; onClose: () => void; onStart: (p: TestPlan) => void; onArchive: (p: TestPlan) => void }) {
  const runs = plan ? executions.filter((e) => e.plan === plan.key) : []
  return (
    <Sheet open={!!plan} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="sm:max-w-xl">
        {plan && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2"><EntityKey>{plan.key}</EntityKey><Badge variant={statusVariant[plan.status]} className="capitalize">{plan.status}</Badge></div>
              <SheetTitle>{plan.name}</SheetTitle>
              <SheetDescription>Release {plan.release} · {formatDate(plan.start)} to {formatDate(plan.end)} · owner {userById(plan.owner).name}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-5 overflow-y-auto px-5">
              <div className="flex items-center gap-6 rounded-xl border border-border p-4">
                <DonutChart data={segs(plan).map((s) => ({ name: s.label, value: s.value, color: s.color }))} size={128} thickness={14} centerValue={`${pct(plan)}%`} centerLabel="executed" />
                <Legend className="flex-col items-start gap-2" items={segs(plan).map((s) => ({ label: s.label, color: s.color, value: s.value }))} />
              </div>
              <div>
                <div className="mb-2 text-micro text-subtle-foreground uppercase">Environments</div>
                <div className="flex flex-wrap gap-1.5">{plan.environments.map((e) => <Badge key={e} variant="neutral"><Server /> {e}</Badge>)}</div>
              </div>
              <div>
                <div className="mb-2 text-micro text-subtle-foreground uppercase">Recent runs</div>
                {runs.length ? (
                  <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
                    {runs.slice(0, 10).map((r) => (
                      <Link key={r.id} href={`/test-execution?plan=${plan.key}&case=${r.caseKey}`} className="flex items-center gap-3 px-3 py-2.5 text-body-sm transition-colors hover:bg-accent/40">
                        <EntityKey>{r.caseKey}</EntityKey>
                        <span className="flex-1 truncate">{r.title}</span>
                        <span className="hidden text-caption text-subtle-foreground tabular-nums sm:inline">{r.duration ? formatDuration(r.duration) : "–"}</span>
                        <RunStatusBadge status={r.status} />
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border p-4 text-center text-body-sm text-muted-foreground">No runs recorded yet. Start the plan to begin executing.</div>
                )}
              </div>
            </div>
            <SheetFooter>
              {plan.status !== "archived" && <Button variant="outline" onClick={() => onArchive(plan)}><Archive /> Archive</Button>}
              {(plan.status === "active" || plan.status === "draft") && <Button onClick={() => onStart(plan)}><Play /> {plan.status === "draft" ? "Start plan" : "Continue testing"}</Button>}
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

const ENVS = ["Staging", "Pre-prod", "Sandbox", "iOS 19", "Android 16"]

function CreatePlanDialog({ open, onOpenChange, onCreate, count }: { open: boolean; onOpenChange: (v: boolean) => void; onCreate: (p: TestPlan) => void; count: number }) {
  const [name, setName] = React.useState("")
  const [project, setProject] = React.useState("PAY")
  const [release, setRelease] = React.useState("")
  const [envs, setEnvs] = React.useState<string[]>(["Staging"])
  const [scope, setScope] = React.useState("regression")
  const [errors, setErrors] = React.useState<{ name?: string; release?: string; envs?: string }>({})

  const submit = () => {
    const e: typeof errors = {}
    if (name.trim().length < 4) e.name = "Give the plan a name of at least 4 characters."
    if (!release.trim()) e.release = "Enter the release this plan signs off."
    if (!envs.length) e.envs = "Pick at least one environment."
    setErrors(e)
    if (Object.keys(e).length) return
    const total = scope === "full" ? 240 : scope === "regression" ? 120 : 38
    onCreate({ key: `${project}-P-${40 + count}`, project, name, release, status: "draft", owner: "u1", start: "2026-12-15T09:00:00Z", end: "2026-12-29T09:00:00Z", total, passed: 0, failed: 0, blocked: 0, untested: total, environments: envs })
    setName(""); setRelease(""); setEnvs(["Staging"]); setScope("regression")
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New test plan</DialogTitle>
          <DialogDescription>Plans start as drafts. Runs are created for every case in scope.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Name" htmlFor="tp-name" required error={errors.name}>
            <Input id="tp-name" autoFocus value={name} aria-invalid={!!errors.name} onChange={(e) => setName(e.target.value)} placeholder="Payments v4.13 release" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Project" htmlFor="tp-project">
              <Select value={project} onValueChange={setProject}>
                <SelectTrigger id="tp-project" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Release" htmlFor="tp-release" required error={errors.release}>
              <Input id="tp-release" value={release} aria-invalid={!!errors.release} onChange={(e) => setRelease(e.target.value)} placeholder="v4.13" />
            </Field>
          </div>
          <Field label="Scope" htmlFor="tp-scope" hint={scope === "ai" ? "AI ranks cases by change impact from linked PRs." : undefined}>
            <Select value={scope} onValueChange={setScope}>
              <SelectTrigger id="tp-scope" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="full">All ready cases (≈240)</SelectItem>
                <SelectItem value="regression">Regression suite (≈120)</SelectItem>
                <SelectItem value="ai">AI-selected by risk (≈38)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Environments" error={errors.envs}>
            <div className="flex flex-wrap gap-2">
              {ENVS.map((env) => {
                const on = envs.includes(env)
                return (
                  <label key={env} className={cn("flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-body-sm transition-colors", on ? "border-primary/50 bg-primary/8" : "border-border hover:border-border-strong")}>
                    <Checkbox checked={on} onCheckedChange={(v) => setEnvs((s) => (v ? [...s, env] : s.filter((x) => x !== env)))} />
                    {env}
                  </label>
                )
              })}
            </div>
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit}>Create plan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
