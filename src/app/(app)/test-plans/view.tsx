"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Plus, Play, MoreHorizontal, Copy, Archive, CalendarRange, Server, ClipboardList, Search, Sparkles, Trash2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { formatDate } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PageHeader, SegmentedBar, Field, StatCard } from "@/components/patterns/primitives"
import { EmptyState, useConfirm } from "@/components/patterns/feedback"
import { EntityKey } from "@/components/patterns/status"
import { DonutChart, Legend } from "@/components/charts/charts"
import { PersonAvatar, usePeople, useWorkspace } from "@/components/shell/workspace"
import { useServerState } from "@/hooks/use-server-state"
import { call, firstErrors } from "@/lib/action-client"
import { createTestPlanAction, deleteTestPlanAction, updateTestPlanAction } from "@/modules/test-plans/actions"
import { createTestRunAction } from "@/modules/test-runs/actions"
import { scopeCaseKeys, testPlanDetail } from "../_data/details"
import type { TestPlan } from "../_data/types"

type PlanDetail = Extract<Awaited<ReturnType<typeof testPlanDetail>>, { ok: true }>["data"]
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

export function TestPlansView({ initial }: { initial: TestPlan[] }) {
  const router = useRouter()
  const { projects, can } = useWorkspace()
  const [data, setData] = useServerState(initial)
  const [now] = React.useState(() => Date.now())
  const [starting, setStarting] = React.useState<string | null>(null)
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
      (p.name + p.key + (p.release ?? "")).toLowerCase().includes(q.toLowerCase())
  )
  const selected = data.find((p) => p.key === openKey) ?? null
  const active = data.filter((p) => p.status === "active")
  const totalLeft = active.reduce((a, p) => a + p.untested, 0)

  const start = async (p: TestPlan) => {
    if (p.status === "active" && p.latestRunId) return router.push(`/test-execution?run=${p.latestRunId}`)
    if (!p.caseCount) return toast.error("This plan has no test cases yet", { description: "Add cases from Test cases with “Add to plan”." })
    setStarting(p.key)
    const run = await call(createTestRunAction({ projectKey: p.project, planKey: p.key, environment: p.environments[0] }), { success: (r: { name?: string }) => `Run started${r.name ? `: ${r.name}` : ""}` })
    setStarting(null)
    if (run) router.push(`/test-execution?run=${(run as { id: string }).id}`)
  }
  const duplicate = async (p: TestPlan) => {
    const detail = await testPlanDetail(p.key)
    if (!detail.ok) return toast.error("Couldn’t copy this plan", { description: detail.error.message })
    const res = await call(
      createTestPlanAction({ projectKey: p.project, name: `${p.name} (copy)`.slice(0, 120), release: p.release || null, environments: p.environments, testCaseKeys: detail.data.caseKeys, status: "DRAFT" }),
      { success: (x: { key: string }) => `Duplicated as ${x.key}` }
    )
    if (res) router.refresh()
  }
  const archive = (p: TestPlan) =>
    confirm({
      title: `Archive ${p.name}?`,
      description: "Archived plans are read-only. Results stay in reports.",
      confirmLabel: "Archive",
      onConfirm: async () => {
        if (await call(updateTestPlanAction({ projectKey: p.project, key: p.key, status: "ARCHIVED" }), { success: `${p.key} archived` })) {
          setData((d) => d.map((x) => (x.key === p.key ? { ...x, status: "archived" } : x)))
          router.refresh()
        }
      },
    })
  const remove = (p: TestPlan) =>
    confirm({
      title: `Delete ${p.name}?`,
      description: "This deletes the plan and its runs. Test cases are kept.",
      destructive: true,
      typeToConfirm: p.key,
      confirmLabel: "Delete plan",
      onConfirm: async () => {
        if (await call(deleteTestPlanAction({ projectKey: p.project, key: p.key }), { success: `${p.key} deleted` })) {
          setData((d) => d.filter((x) => x.key !== p.key))
          setOpenKey(null)
          router.refresh()
        }
      },
    })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Test plans"
        description="Group test cases into release cycles, assign testers and track sign-off."
        actions={can["project:create"] || projects.length ? <Button size="sm" onClick={() => setCreateOpen("1")}><Plus /> New plan</Button> : undefined}
        className="pb-0"
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Active plans" value={active.length} icon={ClipboardList} color="var(--info)" />
        <StatCard index={1} label="Runs remaining" value={totalLeft} icon={Play} color="var(--primary)" />
        <StatCard index={2} label="Avg. pass rate" value={`${Math.round(active.reduce((a, p) => a + passPct(p), 0) / (active.length || 1))}%`} icon={Sparkles} color="var(--success)" />
        <StatCard index={3} label="Due this week" value={active.filter((p) => p.end && Date.parse(p.end) - now < 7 * 864e5).length} icon={CalendarRange} color="var(--warning)" />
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

      {filtered.length === 0 ? (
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
                    {p.start && p.end && <span className="inline-flex items-center gap-1"><CalendarRange className="size-3" />{formatDate(p.start)} to {formatDate(p.end)}</span>}
                    {p.environments.length > 0 && <span className="inline-flex items-center gap-1"><Server className="size-3" />{p.environments.join(", ")}</span>}
                    {p.release && <span>Release {p.release}</span>}
                    <span>{p.caseCount ?? p.total} cases</span>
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
                  {p.owner && <PersonAvatar id={p.owner} />}
                  {(p.status === "active" || p.status === "draft") && (
                    <Button size="sm" variant="outline" loading={starting === p.key} onClick={(e) => { e.stopPropagation(); start(p) }}>
                      <Play /> {p.status === "active" && p.latestRunId ? "Continue" : "Start"}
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

      <PlanSheet plan={selected} onClose={() => setOpenKey(null)} onStart={start} onArchive={archive} />
      <CreatePlanDialog
        open={!!createOpen}
        onOpenChange={(v) => setCreateOpen(v ? "1" : null)}
        onCreate={(key) => { setTab("open"); router.refresh(); toast.success(`${key} created`, { action: { label: "Open", onClick: () => setOpenKey(key) } }) }}
      />
      {confirmDialog}
    </div>
  )
}

function PlanSheet({ plan, onClose, onStart, onArchive }: { plan: TestPlan | null; onClose: () => void; onStart: (p: TestPlan) => void; onArchive: (p: TestPlan) => void }) {
  const person = usePeople()
  const [detail, setDetail] = React.useState<{ key: string; data: PlanDetail | null; error?: string } | null>(null)
  const key = plan?.key
  React.useEffect(() => {
    if (!key) return
    let live = true
    testPlanDetail(key).then((res) => {
      if (live) setDetail(res.ok ? { key, data: res.data } : { key, data: null, error: res.error.message })
    })
    return () => {
      live = false
    }
  }, [key])
  const shown = detail && detail.key === key ? detail : null
  const meta = plan ? [plan.release && `Release ${plan.release}`, plan.start && plan.end && `${formatDate(plan.start)} to ${formatDate(plan.end)}`, plan.owner && `owner ${person(plan.owner).name}`].filter(Boolean).join(" · ") : ""
  return (
    <Sheet open={!!plan} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="sm:max-w-xl">
        {plan && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2"><EntityKey>{plan.key}</EntityKey><Badge variant={statusVariant[plan.status]} className="capitalize">{plan.status}</Badge></div>
              <SheetTitle>{plan.name}</SheetTitle>
              {meta && <SheetDescription>{meta}</SheetDescription>}
            </SheetHeader>
            <div className="flex flex-col gap-5 overflow-y-auto px-5">
              {shown?.data?.description && <p className="text-body-sm text-foreground/90">{shown.data.description}</p>}
              <div className="flex items-center gap-6 rounded-xl border border-border p-4">
                <DonutChart data={segs(plan).map((s) => ({ name: s.label, value: s.value, color: s.color }))} size={128} thickness={14} centerValue={`${pct(plan)}%`} centerLabel="executed" />
                <Legend className="flex-col items-start gap-2" items={segs(plan).map((s) => ({ label: s.label, color: s.color, value: s.value }))} />
              </div>
              {plan.environments.length > 0 && (
                <div>
                  <div className="mb-2 text-micro text-subtle-foreground uppercase">Environments</div>
                  <div className="flex flex-wrap gap-1.5">{plan.environments.map((e) => <Badge key={e} variant="neutral"><Server /> {e}</Badge>)}</div>
                </div>
              )}
              <div>
                <div className="mb-2 text-micro text-subtle-foreground uppercase">Runs</div>
                {!shown ? (
                  <p className="text-body-sm text-muted-foreground">Loading…</p>
                ) : shown.error ? (
                  <p className="text-body-sm text-danger-foreground">{shown.error}</p>
                ) : shown.data!.runs.length ? (
                  <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
                    {shown.data!.runs.slice(0, 10).map((r) => {
                      const total = Object.values(r.counts).reduce((a, b) => a + b, 0)
                      const done = total - (r.counts.UNTESTED ?? 0) - (r.counts.IN_PROGRESS ?? 0)
                      return (
                        <Link key={r.id} href={`/test-execution?run=${r.id}`} className="flex items-center gap-3 px-3 py-2.5 text-body-sm transition-colors hover:bg-accent/40">
                          <span className="flex-1 truncate">{r.name}</span>
                          {r.environment && <span className="hidden text-caption text-subtle-foreground sm:inline">{r.environment}</span>}
                          <span className="text-caption text-muted-foreground tabular-nums">{done}/{total}</span>
                          <Badge variant={r.status === "COMPLETED" ? "success" : r.status === "IN_PROGRESS" ? "info" : "neutral"} className="capitalize">{r.status.toLowerCase().replace("_", " ")}</Badge>
                        </Link>
                      )
                    })}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border p-4 text-center text-body-sm text-muted-foreground">No runs yet. Start the plan to begin executing.</div>
                )}
              </div>
              {shown?.data && shown.data.cases.length > 0 && (
                <div>
                  <div className="mb-2 text-micro text-subtle-foreground uppercase">Cases in scope ({shown.data.caseKeys.length})</div>
                  <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
                    {shown.data.cases.slice(0, 12).map((c) => (
                      <Link key={c.key} href={`/test-cases/${c.key}`} className="flex items-center gap-3 px-3 py-2 text-body-sm transition-colors hover:bg-accent/40">
                        <EntityKey>{c.key}</EntityKey><span className="flex-1 truncate">{c.title}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <SheetFooter>
              {plan.status !== "archived" && shown?.data?.can["plan:manage"] && <Button variant="outline" onClick={() => onArchive(plan)}><Archive /> Archive</Button>}
              {(plan.status === "active" || plan.status === "draft") && <Button onClick={() => onStart(plan)}><Play /> {plan.status === "active" && plan.latestRunId ? "Continue testing" : "Start a run"}</Button>}
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

const ENVS = ["Staging", "Pre-prod", "Sandbox", "Production", "iOS", "Android"]

function CreatePlanDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (v: boolean) => void; onCreate: (key: string) => void }) {
  const { projects } = useWorkspace()
  const [name, setName] = React.useState("")
  const [project, setProject] = React.useState(projects[0]?.key ?? "")
  const [release, setRelease] = React.useState("")
  const [start, setStart] = React.useState("")
  const [end, setEnd] = React.useState("")
  const [envs, setEnvs] = React.useState<string[]>(["Staging"])
  const [scope, setScope] = React.useState<"ready" | "regression" | "none">("regression")
  const [saving, setSaving] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  const submit = async () => {
    const e: Record<string, string> = {}
    if (name.trim().length < 2) e.name = "Give the plan a name."
    if (!project) e.project = "Pick a project."
    if (start && end && start > end) e.endDate = "End date must be on or after the start date."
    setErrors(e)
    if (Object.keys(e).length) return
    setSaving(true)
    const keys = await scopeCaseKeys(project, scope)
    if (!keys.ok) {
      setSaving(false)
      return toast.error("Couldn’t load the cases for this scope", { description: keys.error.message })
    }
    const res = await createTestPlanAction({
      projectKey: project,
      name: name.trim(),
      release: release.trim() || null,
      environments: envs,
      startDate: start || null,
      endDate: end || null,
      testCaseKeys: keys.data,
      status: "DRAFT",
    })
    setSaving(false)
    if (!res.ok) {
      setErrors(firstErrors(res.error.fieldErrors))
      return toast.error("Couldn’t create the plan", { description: res.error.message })
    }
    onCreate((res.data as { key: string }).key)
    setName(""); setRelease(""); setStart(""); setEnd(""); setEnvs(["Staging"]); setScope("regression")
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New test plan</DialogTitle>
          <DialogDescription>Plans start as drafts. Starting one creates a run for every case in scope.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Name" htmlFor="tp-name" required error={errors.name}>
            <Input id="tp-name" autoFocus value={name} aria-invalid={!!errors.name} onChange={(e) => setName(e.target.value)} placeholder="Payments v4.13 release" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Project" htmlFor="tp-project" error={errors.project}>
              <Select value={project} onValueChange={setProject}>
                <SelectTrigger id="tp-project" className="w-full"><SelectValue placeholder="Choose a project" /></SelectTrigger>
                <SelectContent>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Release" htmlFor="tp-release" optional error={errors.release}>
              <Input id="tp-release" value={release} onChange={(e) => setRelease(e.target.value)} placeholder="v4.13" />
            </Field>
            <Field label="Starts" htmlFor="tp-start" optional error={errors.startDate}>
              <Input id="tp-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label="Ends" htmlFor="tp-end" optional error={errors.endDate}>
              <Input id="tp-end" type="date" value={end} aria-invalid={!!errors.endDate} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          </div>
          <Field label="Scope" htmlFor="tp-scope">
            <Select value={scope} onValueChange={(v) => setScope(v as typeof scope)}>
              <SelectTrigger id="tp-scope" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="regression">Cases marked for regression</SelectItem>
                <SelectItem value="ready">All ready cases</SelectItem>
                <SelectItem value="none">Empty, I’ll add cases later</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Environments" error={errors.environments}>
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
          <Button onClick={submit} loading={saving}>Create plan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}