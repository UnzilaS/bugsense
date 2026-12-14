"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Check, X, Ban, SkipForward, Bug, Pause, Play, Timer, ChevronLeft, ChevronRight, Search, ExternalLink, RotateCcw, ListChecks, Flag } from "lucide-react"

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
import { EntityKey, RunStatusBadge, PriorityLabel, StatusDot, type RunStatusKey, type PriorityKey } from "@/components/patterns/status"
import { CreateDefectDialog } from "@/components/patterns/entity-forms"
import { isTypingTarget } from "@/components/shell/shell-provider"
import { toPerson } from "@/components/shell/workspace"
import { call } from "@/lib/action-client"
import { recordExecutionAction, updateTestRunAction } from "@/modules/test-runs/actions"
import type { getTestRun } from "@/modules/test-runs/queries"
import { executionDetail } from "../_data/details"

type RawRun = Awaited<ReturnType<typeof getTestRun>>
type RawExec = RawRun["executions"][number]
/** getTestRun's DTO after JSON (dates as strings). */
export type RunDetail = Omit<RawRun, "startedAt" | "completedAt" | "createdAt" | "executions"> & {
  startedAt: string | null
  completedAt: string | null
  createdAt: string
  executions: (Omit<RawExec, "executedAt"> & { executedAt: string | null })[]
}
export type RunOption = { id: string; name: string; project: string; plan: string | null; environment: string | null; status: string }
type Exec = RunDetail["executions"][number]
type Detail = Extract<Awaited<ReturnType<typeof executionDetail>>, { ok: true }>["data"]
type StepResult = "passed" | "failed" | "blocked" | "skipped" | null
type Draft = { steps: StepResult[]; notes: string[]; comment: string }

const stepButtons = [
  { value: "passed", label: "Pass", key: "P", icon: Check, cls: "data-[on=true]:bg-success data-[on=true]:text-[#0B0D12] data-[on=true]:border-success hover:border-success/60" },
  { value: "failed", label: "Fail", key: "F", icon: X, cls: "data-[on=true]:bg-danger data-[on=true]:text-white data-[on=true]:border-danger hover:border-danger/60" },
  { value: "blocked", label: "Blocked", key: "B", icon: Ban, cls: "data-[on=true]:bg-warning data-[on=true]:text-[#0B0D12] data-[on=true]:border-warning hover:border-warning/60" },
  { value: "skipped", label: "Skip", key: "S", icon: SkipForward, cls: "data-[on=true]:bg-muted-foreground data-[on=true]:text-background data-[on=true]:border-muted-foreground" },
] as const

const low = <T extends string>(v: string) => v.toLowerCase() as T
const isOpen = (s: string) => s === "UNTESTED" || s === "IN_PROGRESS"

function derive(steps: StepResult[]): RunStatusKey {
  if (!steps.length) return "untested"
  if (steps.includes("failed")) return "failed"
  if (steps.includes("blocked")) return "blocked"
  if (steps.every((s) => s === "skipped")) return "skipped"
  if (steps.every((s) => s)) return "passed"
  return steps.some((s) => s) ? "in_progress" : "untested"
}

const draftFrom = (d: Detail): Draft => ({
  steps: d.steps.map((s) => (s.status === "UNTESTED" || s.status === "IN_PROGRESS" ? null : low<NonNullable<StepResult>>(s.status))),
  notes: d.steps.map((s) => s.actualResult),
  comment: d.notes,
})

export function TestExecutionView({ runs, run, initialCase }: { runs: RunOption[]; run: RunDetail | null; initialCase: string | null }) {
  const router = useRouter()
  const [currentId, setCurrentId] = React.useState<string | null>(null)
  const [details, setDetails] = React.useState<Record<string, Detail | { error: string }>>({})
  const [drafts, setDrafts] = React.useState<Record<string, Draft>>({})
  const [activeStep, setActiveStep] = React.useState(0)
  const [filter, setFilter] = React.useState<"all" | "todo" | "done">("all")
  const [q, setQ] = React.useState("")
  const [seconds, setSeconds] = React.useState(0)
  const [paused, setPaused] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [defectOpen, setDefectOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()

  const queue: Exec[] = run?.executions ?? []
  const closed = run ? run.status === "COMPLETED" || run.status === "ABORTED" : true

  // The selected execution: an explicit pick, else ?case=, else the first open one.
  const fallback = (initialCase && queue.find((r) => r.caseKey === initialCase)) || queue.find((r) => isOpen(r.status)) || queue[0]
  const current = (currentId && queue.find((r) => r.id === currentId)) || fallback || null
  const activeId = current?.id ?? null
  const detailEntry = activeId ? details[activeId] : undefined
  const detail = detailEntry && !("error" in detailEntry) ? detailEntry : null
  const draft: Draft | null = activeId ? drafts[activeId] ?? (detail ? draftFrom(detail) : null) : null

  // Load the steps of the selected execution.
  React.useEffect(() => {
    if (!activeId || details[activeId]) return
    let live = true
    executionDetail(activeId).then((res) => {
      if (live) setDetails((d) => ({ ...d, [activeId]: res.ok ? res.data : { error: res.error.message } }))
    })
    return () => {
      live = false
    }
  }, [activeId, details])

  // Reset the timer and focus the first open step whenever the execution changes.
  const [prevActiveId, setPrevActiveId] = React.useState(activeId)
  if (activeId !== prevActiveId) {
    setPrevActiveId(activeId)
    setSeconds(0)
    setActiveStep(Math.max(0, draft?.steps.findIndex((s) => !s) ?? 0))
  }

  React.useEffect(() => {
    if (paused || !current || closed || !isOpen(current.status)) return
    const t = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [paused, current, closed])

  const update = (patch: Partial<Draft>) => {
    if (!activeId || !draft) return
    setDrafts((d) => ({ ...d, [activeId]: { ...draft, ...patch } }))
  }

  const setStep = (i: number, v: StepResult) => {
    if (!draft || closed) return
    const steps = draft.steps.map((s, j) => (j === i ? (s === v ? null : v) : s))
    update({ steps })
    if (v && v !== draft.steps[i] && i < steps.length - 1) setActiveStep(i + 1)
    if (v === "failed") toast.error(`Step ${i + 1} failed`, { description: "Add what happened, then log a defect.", action: { label: "Log defect", onClick: () => setDefectOpen(true) } })
  }

  const visible = queue.filter(
    (r) => (filter === "all" || (filter === "todo" ? isOpen(r.status) : !isOpen(r.status))) && (r.caseKey + r.title).toLowerCase().includes(q.toLowerCase())
  )
  const idx = visible.findIndex((r) => r.id === activeId)
  const go = (d: number) => {
    const next = visible[idx + d]
    if (next) setCurrentId(next.id)
  }

  const complete = async () => {
    if (!current || !detail || !draft || closed) return
    const result = derive(draft.steps)
    if (result === "untested" || result === "in_progress") {
      toast.warning("Some steps have no result", { description: "Mark every step, or skip it, before completing." })
      const first = draft.steps.findIndex((s) => !s)
      if (first >= 0) setActiveStep(first)
      return
    }
    setSaving(true)
    const res = await call(
      recordExecutionAction({
        executionId: current.id,
        status: result.toUpperCase(),
        durationSec: (detail.durationSec || 0) + seconds,
        notes: draft.comment.trim() || null,
        actualResult: draft.notes.filter(Boolean).join("\n") || null,
        steps: detail.steps.map((s, i) => ({ stepId: s.id, status: (draft.steps[i] ?? "skipped").toUpperCase(), actualResult: draft.notes[i]?.trim() || null })),
      }),
      { success: `${current.caseKey} marked ${result}`, description: `Took ${formatDuration(seconds || 1)}` }
    )
    setSaving(false)
    if (!res) return
    setDetails((d) => {
      const next = { ...d }
      delete next[current.id]
      return next
    })
    setDrafts((d) => {
      const next = { ...d }
      delete next[current.id]
      return next
    })
    const next = queue.find((r) => r.id !== current.id && isOpen(r.status))
    if (next) setCurrentId(next.id)
    router.refresh()
  }

  const finishRun = () =>
    run &&
    confirm({
      title: `Complete “${run.name}”?`,
      description: counts.open ? `${counts.open} test${counts.open > 1 ? "s are" : " is"} still open and will stay untested.` : "All tests have a result. The run becomes read-only.",
      confirmLabel: "Complete run",
      onConfirm: async () => {
        if (await call(updateTestRunAction({ runId: run.id, status: "COMPLETED" }), { success: `${run.name} completed` })) router.refresh()
      },
    })

  // keyboard: P/F/B/S mark the active step, ↑/↓ move between steps, Enter completes, , and . switch execution
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target) || !current || !draft) return
      if (document.querySelector("[role=dialog][data-state=open]")) return
      const k = e.key.toLowerCase()
      const map: Record<string, StepResult> = { p: "passed", f: "failed", b: "blocked", s: "skipped" }
      if (map[k]) { e.preventDefault(); setStep(activeStep, map[k]) }
      else if (e.key === "ArrowDown") { e.preventDefault(); setActiveStep((s) => Math.min(s + 1, draft.steps.length - 1)) }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActiveStep((s) => Math.max(s - 1, 0)) }
      else if (e.key === "Enter" && !(e.target as HTMLElement).closest("button,a,[role=option]")) { e.preventDefault(); complete() }
      else if (e.key === ".") go(1)
      else if (e.key === ",") go(-1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const counts = {
    passed: queue.filter((r) => r.status === "PASSED").length,
    failed: queue.filter((r) => r.status === "FAILED").length,
    blocked: queue.filter((r) => r.status === "BLOCKED").length,
    open: queue.filter((r) => isOpen(r.status) || r.status === "SKIPPED").length,
  }
  const assignee = current?.assignee ? toPerson(current.assignee) : null

  if (!run) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title="Test execution" description="Run each step, record what happened and raise defects without leaving the runner." className="pb-0" />
        <EmptyState
          icon={ListChecks}
          title="No open test runs"
          description="Start a run from a test plan. Its tests show up here, ready to execute."
          primaryAction={<Button size="sm" asChild><Link href="/test-plans">Open test plans</Link></Button>}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Test execution"
        description="Run each step, record what happened and raise defects without leaving the runner."
        className="pb-0"
        actions={
          <>
            <Select value={run.id} onValueChange={(v) => { setCurrentId(null); router.push(`/test-execution?run=${v}`) }}>
              <SelectTrigger className="w-72" aria-label="Test run"><SelectValue /></SelectTrigger>
              <SelectContent>
                {runs.map((r) => (
                  <SelectItem key={r.id} value={r.id}><span className="font-mono text-caption text-muted-foreground">{r.plan ?? r.project}</span> {r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!closed && run.can["plan:manage"] && <Button size="sm" variant="outline" onClick={finishRun}><Flag /> Complete run</Button>}
          </>
        }
      />

      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 shadow-card sm:flex-row sm:items-center sm:gap-5">
        <div className="min-w-0 sm:w-64">
          <div className="flex items-center gap-2 truncate text-body-sm font-medium">{run.name}{closed && <Badge variant="neutral" className="capitalize">{run.status.toLowerCase()}</Badge>}</div>
          <div className="text-caption text-muted-foreground">{queue.length - counts.open} of {queue.length} tests complete{run.environment ? ` · ${run.environment}` : ""}{run.buildVersion ? ` · ${run.buildVersion}` : ""}</div>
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
        <EmptyState icon={ListChecks} title="This run has no tests" description="Add cases to its test plan, then start a new run." primaryAction={<Button size="sm" asChild><Link href="/test-plans">Open test plans</Link></Button>} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* queue */}
          <aside className="flex max-h-[calc(100dvh-280px)] min-h-80 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <div className="flex flex-col gap-2 border-b border-border p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter tests…" className="pl-8" aria-label="Filter tests" />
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
              {visible.length === 0 && <div className="p-6 text-center text-body-sm text-muted-foreground">No tests match.</div>}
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
                    <RunStatusBadge status={low<RunStatusKey>(r.status)} />
                  </div>
                  <div className="line-clamp-1 text-body-sm text-foreground">{r.title}</div>
                </button>
              ))}
            </div>
          </aside>

          {/* runner */}
          {current && (
            <AnimatePresence mode="wait">
              <motion.section key={current.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="flex flex-col gap-4">
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <EntityKey>{current.caseKey}</EntityKey>
                        {detail && <Badge variant="outline">v{detail.version}</Badge>}
                        <PriorityLabel priority={low<PriorityKey>(current.priority)} />
                        {run.environment && <Badge variant="neutral">{run.environment}</Badge>}
                        {current.defects > 0 && <Badge variant="danger"><Bug /> {current.defects}</Badge>}
                      </div>
                      <h2 className="text-heading-3">{current.title}</h2>
                      <div className="flex items-center gap-2 text-caption text-muted-foreground">
                        {assignee ? <><UserAvatar user={assignee} size="xs" /> Assigned to {assignee.name}</> : "Unassigned"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!closed && (
                        <>
                          <div className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 font-mono text-body-sm tabular-nums" aria-live="off">
                            <Timer className="size-3.5 text-subtle-foreground" />
                            {String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
                          </div>
                          <Tooltip>
                            <TooltipTrigger asChild><Button size="icon-sm" variant="outline" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Resume timer" : "Pause timer"}>{paused ? <Play /> : <Pause />}</Button></TooltipTrigger>
                            <TooltipContent>{paused ? "Resume timer" : "Pause timer"}</TooltipContent>
                          </Tooltip>
                        </>
                      )}
                      <Tooltip>
                        <TooltipTrigger asChild><Button size="icon-sm" variant="outline" asChild><Link href={`/test-cases/${current.caseKey}`} aria-label="Open test case"><ExternalLink /></Link></Button></TooltipTrigger>
                        <TooltipContent>Open test case</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                  {detail?.preconditions && (
                    <div className="rounded-lg bg-muted/50 px-3 py-2 text-body-sm"><span className="text-muted-foreground">Preconditions: </span>{detail.preconditions}</div>
                  )}
                </div>

                {!detailEntry ? (
                  <div className="rounded-xl border border-border bg-card p-6 text-center text-body-sm text-muted-foreground">Loading steps…</div>
                ) : "error" in detailEntry ? (
                  <div className="rounded-xl border border-danger/30 bg-danger/[0.05] p-6 text-center text-body-sm text-danger-foreground">{detailEntry.error}</div>
                ) : detail && draft && (
                  <>
                    <ol className="flex flex-col gap-2">
                      {detail.steps.map((s, i) => {
                        const res = draft.steps[i]
                        return (
                          <li
                            key={s.id}
                            onClick={() => setActiveStep(i)}
                            className={cn("rounded-xl border bg-card p-4 transition-colors", i === activeStep ? "border-primary/50 ring-1 ring-primary/25" : "border-border", res === "failed" && "border-danger/40")}
                          >
                            <div className="grid gap-3 md:grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-start">
                              <span className={cn("grid size-7 place-items-center rounded-full border text-caption font-medium tabular-nums", res === "passed" ? "border-success bg-success/15 text-success-foreground" : res === "failed" ? "border-danger bg-danger/15 text-danger-foreground" : res === "blocked" ? "border-warning bg-warning/15 text-warning-foreground" : "border-border text-muted-foreground")}>{i + 1}</span>
                              <div><div className="text-micro text-subtle-foreground uppercase">Action</div><div className="text-body-sm">{s.action}</div>{s.testData && <code className="mt-1 inline-block rounded-xs bg-muted px-1.5 py-0.5 font-mono text-caption">{s.testData}</code>}</div>
                              <div><div className="text-micro text-subtle-foreground uppercase">Expected</div><div className="text-body-sm text-muted-foreground">{s.expected}</div></div>
                              <div className="flex gap-1" role="group" aria-label={`Result for step ${i + 1}`}>
                                {stepButtons.map((b) => (
                                  <Tooltip key={b.value}>
                                    <TooltipTrigger asChild>
                                      <button
                                        data-on={res === b.value}
                                        aria-pressed={res === b.value}
                                        aria-label={`${b.label} step ${i + 1}`}
                                        disabled={closed}
                                        onClick={(e) => { e.stopPropagation(); setActiveStep(i); setStep(i, b.value) }}
                                        className={cn("grid size-8 place-items-center rounded-md border border-border text-muted-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-60", b.cls)}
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
                                      value={draft.notes[i] ?? ""}
                                      readOnly={closed}
                                      onChange={(e) => update({ notes: draft.notes.map((n, j) => (j === i ? e.target.value : n)) })}
                                      placeholder={res === "failed" ? "Actual result: what happened instead?" : "What is blocking this step?"}
                                      className="min-h-16"
                                      aria-label={`Notes for step ${i + 1}`}
                                    />
                                    {detail.can["defect:create"] && <div className="flex gap-2"><Button size="xs" variant="destructive-soft" onClick={() => setDefectOpen(true)}><Bug /> Log defect</Button></div>}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </li>
                        )
                      })}
                      {detail.steps.length === 0 && <li className="rounded-xl border border-border bg-card p-4 text-body-sm text-muted-foreground">This case version has no steps.</li>}
                    </ol>
                    {!closed && (
                      <Textarea value={draft.comment} onChange={(e) => update({ comment: e.target.value })} placeholder="Notes for this test (optional)" className="min-h-14" aria-label="Execution notes" />
                    )}
                    {detail.defects.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                        Defects logged here:
                        {detail.defects.map((d) => <Link key={d.key} href={`/defects/${d.key}`} className="font-mono text-foreground underline-offset-4 hover:underline">{d.key}</Link>)}
                      </div>
                    )}
                    <div className="hidden flex-wrap items-center gap-x-4 gap-y-1 px-1 text-caption text-subtle-foreground md:flex">
                      <span className="flex items-center gap-1"><Kbd>P</Kbd><Kbd>F</Kbd><Kbd>B</Kbd><Kbd>S</Kbd> mark the active step</span>
                      <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> move between steps</span>
                      <span className="flex items-center gap-1"><Kbd>,</Kbd><Kbd>.</Kbd> previous / next test</span>
                      <span className="flex items-center gap-1"><Kbd>Enter</Kbd> complete</span>
                    </div>

                    <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-xl border border-border bg-elevated/95 p-3 shadow-popover backdrop-blur sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3 text-body-sm">
                        <span className="text-muted-foreground">Result</span>
                        <RunStatusBadge status={isOpen(current.status) || drafts[current.id] ? derive(draft.steps) : low<RunStatusKey>(current.status)} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button size="icon-sm" variant="ghost" onClick={() => go(-1)} disabled={idx <= 0} aria-label="Previous test"><ChevronLeft /></Button>
                        <Button size="icon-sm" variant="ghost" onClick={() => go(1)} disabled={idx < 0 || idx >= visible.length - 1} aria-label="Next test"><ChevronRight /></Button>
                        {!closed && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => confirm({ title: "Clear these results?", description: "Step results and notes you entered here are cleared. Nothing is saved until you complete the test.", confirmLabel: "Clear", onConfirm: () => { update({ steps: draft.steps.map(() => null), notes: draft.notes.map(() => "") }); setActiveStep(0); setSeconds(0) } })}><RotateCcw /> Reset</Button>
                            {detail.can["defect:create"] && <Button size="sm" variant="destructive-soft" onClick={() => setDefectOpen(true)}><Bug /> Log defect</Button>}
                            {detail.can["execution:execute"] && <Button size="sm" onClick={complete} loading={saving}><Check /> {isOpen(current.status) ? "Complete & next" : "Save result"}</Button>}
                          </>
                        )}
                      </div>
                    </div>
                  </>
                )}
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
          defaultProject={run.project.key}
          prefill={{ title: `${current.title}: ${draft?.notes.find(Boolean) || "step failed"}`.slice(0, 110), linkedCase: current.caseKey, executionId: current.id }}
        />
      )}
      {confirmDialog}
    </div>
  )
}
