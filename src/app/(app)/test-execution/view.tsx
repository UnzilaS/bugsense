"use client"

import * as React from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Check, X, Ban, SkipForward, Bug, Pause, Play, Timer, ChevronLeft, ChevronRight, Search, ExternalLink, Paperclip, RotateCcw, ListChecks } from "lucide-react"

import { cn } from "@/lib/utils"
import { formatDuration } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Kbd } from "@/components/ui/kbd"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { PageHeader, SegmentedBar, UserAvatar } from "@/components/patterns/primitives"
import { EmptyState, useConfirm } from "@/components/patterns/feedback"
import { EntityKey, RunStatusBadge, PriorityLabel, StatusDot } from "@/components/patterns/status"
import { CreateDefectDialog } from "@/components/patterns/entity-forms"
import { isTypingTarget } from "@/components/shell/shell-provider"
import { useQueryFlag } from "@/hooks/use-query-flag"
import { testPlans, executions, testCaseByKey, userById, type RunStatus, type Execution } from "@/mocks/data"

type StepResult = "passed" | "failed" | "blocked" | "skipped" | null
type RunState = Execution & { steps: StepResult[]; notes: string[]; comment: string }

const stepButtons = [
  { value: "passed", label: "Pass", key: "P", icon: Check, cls: "data-[on=true]:bg-success data-[on=true]:text-[#0B0D12] data-[on=true]:border-success hover:border-success/60" },
  { value: "failed", label: "Fail", key: "F", icon: X, cls: "data-[on=true]:bg-danger data-[on=true]:text-white data-[on=true]:border-danger hover:border-danger/60" },
  { value: "blocked", label: "Blocked", key: "B", icon: Ban, cls: "data-[on=true]:bg-warning data-[on=true]:text-[#0B0D12] data-[on=true]:border-warning hover:border-warning/60" },
  { value: "skipped", label: "Skip", key: "S", icon: SkipForward, cls: "data-[on=true]:bg-muted-foreground data-[on=true]:text-background data-[on=true]:border-muted-foreground" },
] as const

function derive(steps: StepResult[]): RunStatus {
  if (steps.includes("failed")) return "failed"
  if (steps.includes("blocked")) return "blocked"
  if (steps.every((s) => s === "skipped")) return "skipped"
  if (steps.every((s) => s)) return "passed"
  return steps.some((s) => s) ? "in_progress" : "untested"
}

const runnable = testPlans.filter((p) => p.status === "active" || p.status === "draft")

export function TestExecutionView() {
  const [planParam] = useQueryFlag("plan")
  const [caseParam] = useQueryFlag("case")
  const [planKey, setPlanKey] = React.useState(runnable[0].key)
  const [runs, setRuns] = React.useState<Record<string, RunState>>({})
  const [currentId, setCurrentId] = React.useState<string | null>(null)
  const [activeStep, setActiveStep] = React.useState(0)
  const [filter, setFilter] = React.useState<"all" | "todo" | "done">("all")
  const [q, setQ] = React.useState("")
  const [seconds, setSeconds] = React.useState(0)
  const [paused, setPaused] = React.useState(false)
  const [defectOpen, setDefectOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()

  // Build run state per plan (sample data; real runs come from the API later).
  const queue: RunState[] = React.useMemo(() => {
    const base = executions.filter((e) => e.plan === planKey)
    return base.map((e) => {
      if (runs[e.id]) return runs[e.id]
      const tc = testCaseByKey(e.caseKey)
      const n = tc?.steps.length ?? 3
      const fill: StepResult = e.status === "passed" ? "passed" : e.status === "skipped" ? "skipped" : null
      const steps: StepResult[] = Array.from({ length: n }, (_, i) =>
        e.status === "failed" ? (i < n - 1 ? "passed" : "failed") : e.status === "blocked" ? (i === 0 ? "blocked" : null) : e.status === "in_progress" ? (i === 0 ? "passed" : null) : fill
      )
      return { ...e, steps, notes: Array(n).fill(""), comment: "" }
    })
  }, [planKey, runs])

  // ?plan= arrives after mount (read from the URL); adopt it once, during render.
  const [seenPlanParam, setSeenPlanParam] = React.useState(planParam)
  if (planParam !== seenPlanParam) {
    setSeenPlanParam(planParam)
    if (planParam && runnable.some((p) => p.key === planParam)) setPlanKey(planParam)
  }

  // The selected run: an explicit pick, else ?case=, else the first open run.
  const fallback = (caseParam && queue.find((r) => r.caseKey === caseParam)) || queue.find((r) => r.status === "untested" || r.status === "in_progress") || queue[0]
  const current = (currentId && queue.find((r) => r.id === currentId)) || fallback || null
  const activeId = current?.id ?? null
  const tc = current ? testCaseByKey(current.caseKey) : undefined
  const plan = testPlans.find((p) => p.key === planKey)!

  // Reset the timer and focus the first open step whenever the run changes.
  const [prevActiveId, setPrevActiveId] = React.useState(activeId)
  if (activeId !== prevActiveId) {
    setPrevActiveId(activeId)
    setSeconds(0)
    setActiveStep(Math.max(0, current?.steps.findIndex((s) => !s) ?? 0))
  }

  React.useEffect(() => {
    if (paused || !current || ["passed", "failed", "blocked", "skipped"].includes(current.status)) return
    const t = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [paused, current])

  const update = (patch: Partial<RunState>) => current && setRuns((r) => ({ ...r, [current.id]: { ...current, ...patch } }))

  const setStep = (i: number, v: StepResult) => {
    if (!current) return
    const steps = current.steps.map((s, j) => (j === i ? (s === v ? null : v) : s))
    update({ steps, status: derive(steps) === "untested" ? "untested" : "in_progress" })
    if (v && v !== current.steps[i] && i < steps.length - 1) setActiveStep(i + 1)
    if (v === "failed") toast.error(`Step ${i + 1} failed`, { description: "Add what happened, then log a defect.", action: { label: "Log defect", onClick: () => setDefectOpen(true) } })
  }

  const visible = queue.filter(
    (r) =>
      (filter === "all" || (filter === "todo" ? r.status === "untested" || r.status === "in_progress" : !["untested", "in_progress"].includes(r.status))) &&
      (r.caseKey + r.title).toLowerCase().includes(q.toLowerCase())
  )
  const idx = visible.findIndex((r) => r.id === activeId)
  const go = (d: number) => {
    const next = visible[idx + d]
    if (next) setCurrentId(next.id)
  }

  const complete = () => {
    if (!current) return
    const result = derive(current.steps)
    if (result === "untested" || result === "in_progress") {
      toast.warning("Some steps have no result", { description: "Mark every step, or skip it, before completing." })
      const first = current.steps.findIndex((s) => !s)
      if (first >= 0) setActiveStep(first)
      return
    }
    update({ status: result, duration: current.duration + seconds, defects: result === "failed" ? Math.max(1, current.defects) : current.defects })
    toast.success(`${current.caseKey} marked ${result}`, { description: `Took ${formatDuration(seconds || 1)}` })
    const next = queue.find((r) => r.id !== current.id && (r.status === "untested" || r.status === "in_progress"))
    if (next) setCurrentId(next.id)
  }

  // keyboard: P/F/B/S mark the active step, ↑/↓ move between steps, Enter completes, , and . switch run
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target) || !current) return
      if (document.querySelector("[role=dialog][data-state=open]")) return
      const k = e.key.toLowerCase()
      const map: Record<string, StepResult> = { p: "passed", f: "failed", b: "blocked", s: "skipped" }
      if (map[k]) { e.preventDefault(); setStep(activeStep, map[k]) }
      else if (e.key === "ArrowDown") { e.preventDefault(); setActiveStep((s) => Math.min(s + 1, current.steps.length - 1)) }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActiveStep((s) => Math.max(s - 1, 0)) }
      else if (e.key === "Enter" && !(e.target as HTMLElement).closest("button,a,[role=option]")) { e.preventDefault(); complete() }
      else if (e.key === ".") go(1)
      else if (e.key === ",") go(-1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const counts = {
    passed: queue.filter((r) => r.status === "passed").length,
    failed: queue.filter((r) => r.status === "failed").length,
    blocked: queue.filter((r) => r.status === "blocked").length,
    open: queue.filter((r) => r.status === "untested" || r.status === "in_progress" || r.status === "skipped").length,
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Test execution"
        description="Run each step, record what happened and raise defects without leaving the runner."
        className="pb-0"
        actions={
          <Select value={planKey} onValueChange={(v) => { setPlanKey(v); setCurrentId(null) }}>
            <SelectTrigger className="w-72" aria-label="Test plan"><SelectValue /></SelectTrigger>
            <SelectContent>{runnable.map((p) => <SelectItem key={p.key} value={p.key}><span className="font-mono text-caption text-muted-foreground">{p.key}</span> {p.name}</SelectItem>)}</SelectContent>
          </Select>
        }
      />

      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 shadow-card sm:flex-row sm:items-center sm:gap-5">
        <div className="min-w-0 sm:w-64">
          <div className="truncate text-body-sm font-medium">{plan.name}</div>
          <div className="text-caption text-muted-foreground">{queue.length - counts.open} of {queue.length} runs complete · {plan.environments.join(", ")}</div>
        </div>
        <SegmentedBar className="my-1 sm:my-0 sm:flex-1" height={8} segments={[{ label: "Passed", value: counts.passed, color: "var(--success)" }, { label: "Failed", value: counts.failed, color: "var(--danger)" }, { label: "Blocked", value: counts.blocked, color: "var(--warning)" }, { label: "Open", value: counts.open, color: "var(--border-strong)" }]} />
        <div className="flex gap-3 text-caption text-muted-foreground tabular-nums">
          <span className="flex items-center gap-1.5"><StatusDot tone="success" />{counts.passed}</span>
          <span className="flex items-center gap-1.5"><StatusDot tone="danger" />{counts.failed}</span>
          <span className="flex items-center gap-1.5"><StatusDot tone="warning" />{counts.blocked}</span>
          <span className="flex items-center gap-1.5"><StatusDot tone="neutral" />{counts.open}</span>
        </div>
      </div>

      {queue.length === 0 ? (
        <EmptyState icon={ListChecks} title="This plan has no runs yet" description="Draft plans get runs once they're started. Pick an active plan to keep testing." primaryAction={<Button size="sm" onClick={() => setPlanKey(runnable[0].key)}>Open {runnable[0].key}</Button>} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* queue */}
          <aside className="flex max-h-[calc(100dvh-280px)] min-h-80 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <div className="flex flex-col gap-2 border-b border-border p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter runs…" className="pl-8" aria-label="Filter runs" />
              </div>
              <div className="flex gap-1" role="tablist">
                {(["all", "todo", "done"] as const).map((f) => (
                  <button key={f} role="tab" aria-selected={filter === f} onClick={() => setFilter(f)} className={cn("rounded-md px-2.5 py-1 text-caption font-medium capitalize outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", filter === f ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}>
                    {f === "todo" ? "To do" : f}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-1.5">
              {visible.length === 0 && <div className="p-6 text-center text-body-sm text-muted-foreground">No runs match.</div>}
              {visible.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setCurrentId(r.id)}
                  aria-current={r.id === activeId}
                  className={cn("relative flex w-full flex-col gap-1 rounded-lg px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", r.id === activeId ? "bg-accent" : "hover:bg-accent/50")}
                >
                  {r.id === activeId && <motion.span layoutId="run-active" className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-primary" />}
                  <div className="flex items-center justify-between gap-2">
                    <EntityKey>{r.caseKey}</EntityKey>
                    <RunStatusBadge status={r.status} />
                  </div>
                  <div className="line-clamp-1 text-body-sm text-foreground">{r.title}</div>
                </button>
              ))}
            </div>
          </aside>

          {/* runner */}
          {current && tc && (
            <AnimatePresence mode="wait">
              <motion.section key={current.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="flex flex-col gap-4">
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <EntityKey>{current.caseKey}</EntityKey>
                        <span className="font-mono text-caption text-subtle-foreground">{current.id}</span>
                        <PriorityLabel priority={current.priority} />
                        <Badge variant="neutral">{current.environment}</Badge>
                      </div>
                      <h2 className="text-heading-3">{current.title}</h2>
                      <div className="flex items-center gap-2 text-caption text-muted-foreground"><UserAvatar user={userById(current.assignee)} size="xs" /> Assigned to {userById(current.assignee).name}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 font-mono text-body-sm tabular-nums" aria-live="off">
                        <Timer className="size-3.5 text-subtle-foreground" />
                        {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
                      </div>
                      <Tooltip>
                        <TooltipTrigger asChild><Button size="icon-sm" variant="outline" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Resume timer" : "Pause timer"}>{paused ? <Play /> : <Pause />}</Button></TooltipTrigger>
                        <TooltipContent>{paused ? "Resume timer" : "Pause timer"}</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild><Button size="icon-sm" variant="outline" asChild><Link href={`/test-cases/${current.caseKey}`} aria-label="Open test case"><ExternalLink /></Link></Button></TooltipTrigger>
                        <TooltipContent>Open test case</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                  {tc.preconditions && (
                    <div className="rounded-lg bg-muted/50 px-3 py-2 text-body-sm"><span className="text-muted-foreground">Preconditions: </span>{tc.preconditions}</div>
                  )}
                </div>

                <ol className="flex flex-col gap-2">
                  {tc.steps.map((s, i) => {
                    const res = current.steps[i]
                    return (
                      <li
                        key={i}
                        onClick={() => setActiveStep(i)}
                        className={cn(
                          "rounded-xl border bg-card p-4 transition-colors",
                          i === activeStep ? "border-primary/50 ring-1 ring-primary/25" : "border-border",
                          res === "failed" && "border-danger/40",
                        )}
                      >
                        <div className="grid gap-3 md:grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-start">
                          <span className={cn("grid size-7 place-items-center rounded-full border text-caption font-medium tabular-nums", res === "passed" ? "border-success bg-success/15 text-success-foreground" : res === "failed" ? "border-danger bg-danger/15 text-danger-foreground" : res === "blocked" ? "border-warning bg-warning/15 text-warning-foreground" : "border-border text-muted-foreground")}>{i + 1}</span>
                          <div><div className="text-micro text-subtle-foreground uppercase">Action</div><div className="text-body-sm">{s.action}</div>{s.data && <code className="mt-1 inline-block rounded-xs bg-muted px-1.5 py-0.5 font-mono text-caption">{s.data}</code>}</div>
                          <div><div className="text-micro text-subtle-foreground uppercase">Expected</div><div className="text-body-sm text-muted-foreground">{s.expected}</div></div>
                          <div className="flex gap-1" role="group" aria-label={`Result for step ${i + 1}`}>
                            {stepButtons.map((b) => (
                              <Tooltip key={b.value}>
                                <TooltipTrigger asChild>
                                  <button
                                    data-on={res === b.value}
                                    aria-pressed={res === b.value}
                                    aria-label={`${b.label} step ${i + 1}`}
                                    onClick={(e) => { e.stopPropagation(); setActiveStep(i); setStep(i, b.value) }}
                                    className={cn("grid size-8 place-items-center rounded-md border border-border text-muted-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", b.cls)}
                                  >
                                    <b.icon className="size-4" />
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent>{b.label} <Kbd>{b.key}</Kbd></TooltipContent>
                              </Tooltip>
                            ))}
                          </div>
                        </div>
                        <AnimatePresence initial={false}>
                          {(res === "failed" || res === "blocked") && (
                            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                              <div className="mt-3 flex flex-col gap-2 md:ml-10">
                                <Textarea
                                  value={current.notes[i]}
                                  onChange={(e) => update({ notes: current.notes.map((n, j) => (j === i ? e.target.value : n)) })}
                                  placeholder={res === "failed" ? "Actual result: what happened instead?" : "What is blocking this step?"}
                                  className="min-h-16"
                                  aria-label={`Notes for step ${i + 1}`}
                                />
                                <div className="flex gap-2">
                                  <Button size="xs" variant="destructive-soft" onClick={() => setDefectOpen(true)}><Bug /> Log defect</Button>
                                  <Button size="xs" variant="ghost" onClick={() => toast.success("Screenshot attached", { description: `step-${i + 1}.png · 248 KB` })}><Paperclip /> Attach screenshot</Button>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </li>
                    )
                  })}
                </ol>
                <div className="hidden flex-wrap items-center gap-x-4 gap-y-1 px-1 text-caption text-subtle-foreground md:flex">
                  <span className="flex items-center gap-1"><Kbd>P</Kbd><Kbd>F</Kbd><Kbd>B</Kbd><Kbd>S</Kbd> mark the active step</span>
                  <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> move between steps</span>
                  <span className="flex items-center gap-1"><Kbd>,</Kbd><Kbd>.</Kbd> previous / next run</span>
                  <span className="flex items-center gap-1"><Kbd>Enter</Kbd> complete</span>
                </div>

                <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-xl border border-border bg-elevated/95 p-3 shadow-popover backdrop-blur sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 text-body-sm">
                    <span className="text-muted-foreground">Result</span>
                    <RunStatusBadge status={derive(current.steps)} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="icon-sm" variant="ghost" onClick={() => go(-1)} disabled={idx <= 0} aria-label="Previous run"><ChevronLeft /></Button>
                    <Button size="icon-sm" variant="ghost" onClick={() => go(1)} disabled={idx < 0 || idx >= visible.length - 1} aria-label="Next run"><ChevronRight /></Button>
                    <Button size="sm" variant="outline" onClick={() => confirm({ title: "Reset this run?", description: "All step results and notes for this run are cleared.", confirmLabel: "Reset", onConfirm: () => { update({ steps: current.steps.map(() => null), notes: current.notes.map(() => ""), status: "untested" }); setActiveStep(0); setSeconds(0) } })}><RotateCcw /> Reset</Button>
                    <Button size="sm" variant="destructive-soft" onClick={() => setDefectOpen(true)}><Bug /> Log defect</Button>
                    <Button size="sm" onClick={complete}><Check /> Complete & next</Button>
                  </div>
                </div>
              </motion.section>
            </AnimatePresence>
          )}
        </div>
      )}

      {current && (
        <CreateDefectDialog
          key={current.id}
          open={defectOpen}
          onOpenChange={setDefectOpen}
          defaultProject={current.caseKey.split("-")[0]}
          prefill={{ title: `${current.title}: ${current.notes.find(Boolean) || "step failed"}`.slice(0, 110), linkedCase: current.caseKey }}
        />
      )}
      {confirmDialog}
    </div>
  )
}
