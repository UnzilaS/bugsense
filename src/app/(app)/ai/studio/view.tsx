"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Sparkles, Wand2, Check, X, ChevronDown, Bookmark, BookmarkCheck, FlaskConical, ShieldAlert, FileSearch, Bug, Repeat, Gauge, Pencil, History } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Kbd } from "@/components/ui/kbd"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageHeader, Field } from "@/components/patterns/primitives"
import { EmptyState } from "@/components/patterns/feedback"
import { EntityKey, PriorityLabel, type PriorityKey } from "@/components/patterns/status"
import { CreateDefectDialog } from "@/components/patterns/entity-forms"
import { useWorkspace } from "@/components/shell/workspace"
import { useServerState } from "@/hooks/use-server-state"
import { call } from "@/lib/action-client"
import { requestGenerationAction, reviewDraftsAction, updateGenerationAction } from "@/modules/ai/actions"
import { createSuiteAction } from "@/modules/regression/actions"
import { generationDetail, type DraftItem, type GenerationDetail } from "../../_data/details"
import { lower, upper } from "../../_data/keys"
import { aiKindLabel, aiStatusMeta, GenerationOutput, isDraftKind, isWaiting, studioHref, type GenerationRow } from "../_shared"

const modes = [
  { id: "test_cases", label: "Test cases", icon: FlaskConical, hint: "Full cases with steps from a requirement" },
  { id: "edge_cases", label: "Edge cases", icon: ShieldAlert, hint: "Boundaries, negatives and abuse paths" },
  { id: "requirement_review", label: "Requirement review", icon: FileSearch, hint: "Find gaps and ambiguity before testing" },
  { id: "defect_draft", label: "Defect report", icon: Bug, hint: "Turn notes or logs into a clean report" },
  { id: "regression_selection", label: "Regression scope", icon: Repeat, hint: "Rank cases by change impact" },
  { id: "risk_analysis", label: "Release risk", icon: Gauge, hint: "Score risk areas for a release" },
] as const
type Mode = (typeof modes)[number]["id"]
type Req = { key: string; title: string; project: string }

export function AiStudioView({ requirements, recent, initial, initialReq }: { requirements: Req[]; recent: GenerationRow[]; initial: GenerationDetail | null; initialReq: string | null }) {
  const router = useRouter()
  const { projects } = useWorkspace()
  const startReq = requirements.find((r) => r.key === initialReq) ?? null
  const [mode, setMode] = React.useState<Mode>(() => (initial ? (lower(initial.kind) as Mode) : "test_cases"))
  const [project, setProject] = React.useState(initial?.project ?? startReq?.project ?? projects[0]?.key ?? "")
  const [reqKey, setReqKey] = React.useState(initial?.requirement?.key ?? startReq?.key ?? "none")
  const [text, setText] = React.useState("")
  const [count, setCount] = React.useState("10")
  const [opts, setOpts] = React.useState({ negative: true, boundary: true, security: true, accessibility: false })
  const [submitting, setSubmitting] = React.useState(false)
  const [current, setCurrent] = useServerState(initial)

  const projectReqs = requirements.filter((r) => r.project === project)
  const draftMode = isDraftKind(mode)

  // Poll while the AI is still working on the open generation.
  const waiting = current ? isWaiting(lower(current.status)) : false
  React.useEffect(() => {
    if (!waiting || !current) return
    const { project: p, id } = current
    const t = setInterval(async () => {
      const r = await generationDetail(p, id)
      if (r.ok && !isWaiting(lower(r.data.status))) {
        setCurrent(r.data)
        router.refresh()
      }
    }, 5000)
    return () => clearInterval(t)
  }, [waiting, current, setCurrent, router])

  const generate = React.useCallback(async () => {
    if (!project) return toast.warning("Choose a project first")
    if (mode === "defect_draft" && !text.trim()) return toast.warning("Paste notes or logs first", { description: "Defect drafts are written from what you observed." })
    if (draftMode && reqKey === "none" && !text.trim()) return toast.warning("Pick a requirement or describe the feature", { description: "Test cases need something to test against." })
    const focus = draftMode ? `Include: ${Object.entries(opts).filter(([, v]) => v).map(([k]) => k).join(", ") || "happy paths only"}.` : ""
    const instructions = [text.trim(), focus].filter(Boolean).join("\n\n") || undefined
    setSubmitting(true)
    const res = await call(
      requestGenerationAction({
        projectKey: project,
        kind: upper(mode),
        requirementKey: reqKey === "none" ? undefined : reqKey,
        instructions,
        count: draftMode ? Number(count) : undefined,
      })
    )
    setSubmitting(false)
    if (!res) return
    toast.success("Generation queued", { description: "Results appear here as soon as the AI finishes." })
    router.replace(studioHref({ project, id: (res as { id: string }).id }), { scroll: false })
  }, [project, mode, text, draftMode, reqKey, opts, count, router])

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault()
        if (!submitting) generate()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [generate, submitting])

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={<span className="inline-flex items-center gap-1.5 text-primary"><Sparkles className="size-3" /> AI</span>}
        title="AI Testing Studio"
        description="Generate test cases, edge cases and reviews from your requirements. Nothing is added until you accept it."
        className="pb-0"
        actions={<Button size="sm" variant="outline" onClick={() => router.push("/ai/history")}><History /> History</Button>}
      />

      <div className="grid gap-5 xl:grid-cols-[400px_minmax(0,1fr)]">
        <div className="flex h-fit flex-col gap-5 rounded-xl border border-border bg-card p-5 shadow-card xl:sticky xl:top-[calc(var(--spacing-topbar)+1.5rem)]">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="What to generate">
            {modes.map((m) => (
              <button
                key={m.id}
                role="radio"
                aria-checked={mode === m.id}
                onClick={() => setMode(m.id)}
                className={cn("flex flex-col items-start gap-1 rounded-lg border p-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", mode === m.id ? "border-primary/60 bg-primary/8" : "border-border hover:border-border-strong")}
              >
                <m.icon className={cn("size-4", mode === m.id ? "text-primary" : "text-muted-foreground")} />
                <span className="text-body-sm font-medium">{m.label}</span>
              </button>
            ))}
          </div>
          <p className="-mt-2 text-caption text-muted-foreground">{modes.find((m) => m.id === mode)!.hint}</p>

          <Field label="Project" htmlFor="ai-project">
            <Select value={project} onValueChange={(v) => { setProject(v); setReqKey("none") }}>
              <SelectTrigger id="ai-project" className="w-full"><SelectValue placeholder="Choose a project" /></SelectTrigger>
              <SelectContent>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Source requirement" htmlFor="ai-req" optional>
            <Select value={reqKey} onValueChange={setReqKey}>
              <SelectTrigger id="ai-req" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No requirement</SelectItem>
                {projectReqs.map((r) => <SelectItem key={r.key} value={r.key}><span className="font-mono text-caption text-muted-foreground">{r.key}</span> <span className="truncate">{r.title}</span></SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label={mode === "defect_draft" ? "Notes, logs or steps you saw" : mode === "regression_selection" ? "What changed" : "Extra context"} htmlFor="ai-text" optional={mode !== "defect_draft"} hint="Sent to the AI with the requirement.">
            <Textarea id="ai-text" value={text} onChange={(e) => setText(e.target.value)} className="min-h-24" placeholder={mode === "defect_draft" ? "Paste console output, steps, screenshot notes…" : mode === "regression_selection" ? "PR title and summary, or the modules touched" : "e.g. EU issuers only, timeout is 10 minutes"} />
          </Field>
          {draftMode && (
            <>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                {(Object.keys(opts) as (keyof typeof opts)[]).map((k) => (
                  <label key={k} className="flex items-center justify-between gap-2 text-body-sm capitalize">
                    {k}
                    <Switch size="sm" checked={opts[k]} onCheckedChange={(v) => setOpts((o) => ({ ...o, [k]: v }))} />
                  </label>
                ))}
              </div>
              <Field label="Maximum results" htmlFor="ai-count">
                <Select value={count} onValueChange={setCount}>
                  <SelectTrigger id="ai-count" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{["5", "10", "15", "25"].map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            </>
          )}
          <Button onClick={generate} loading={submitting} disabled={!project}>
            <Wand2 /> Generate <Kbd className="ml-1 border-primary-foreground/20 bg-transparent text-primary-foreground/80">Ctrl ↵</Kbd>
          </Button>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          {current ? (
            <Results key={current.id} g={current} onChange={setCurrent} />
          ) : (
            <>
              <EmptyState icon={Sparkles} title="Ready when you are" description="Pick what to generate and a requirement, then press Generate. Open a recent generation below to review it." className="py-16" />
              {recent.length > 0 && <RecentList recent={recent} />}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function RecentList({ recent }: { recent: GenerationRow[] }) {
  return (
    <section aria-label="Recent generations" className="flex flex-col gap-2">
      <h2 className="px-1 text-body-sm font-medium">Recent generations</h2>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        {recent.map((g) => {
          const m = aiStatusMeta[g.status] ?? aiStatusMeta.pending
          return (
            <Link key={g.id} href={studioHref(g)} scroll={false} className="flex items-center gap-3 border-b border-border px-4 py-2.5 text-body-sm last:border-0 hover:bg-accent/40">
              <span className="flex-1 truncate">{g.title}</span>
              <span className="hidden text-caption text-muted-foreground sm:inline">{aiKindLabel[g.kind]}</span>
              <Badge variant={m.variant} dot>{m.label}</Badge>
              <span className="w-16 text-right text-caption text-subtle-foreground">{timeAgo(g.at)}</span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

type Decision = "accepted" | "rejected"

function Results({ g, onChange }: { g: GenerationDetail; onChange: (g: GenerationDetail) => void }) {
  const router = useRouter()
  const kind = lower(g.kind)
  const status = lower(g.status)
  const m = aiStatusMeta[status] ?? aiStatusMeta.pending
  const items: DraftItem[] = isDraftKind(kind) ? ((g.output as { items?: DraftItem[] })?.items ?? []) : []
  const [decisions, setDecisions] = React.useState<Record<number, Decision>>({})
  const [titles, setTitles] = React.useState<Record<number, string>>({})
  const [expanded, setExpanded] = React.useState<number | null>(null)
  const [editing, setEditing] = React.useState<number | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [defectOpen, setDefectOpen] = React.useState(false)
  const canReview = !!g.can["ai:review_drafts"]

  const reload = async () => {
    const r = await generationDetail(g.project, g.id)
    if (r.ok) onChange(r.data)
    router.refresh()
  }

  const open = items.map((it, i) => ({ it, i })).filter(({ it }) => !it.acceptedKey && !it.rejected)
  const acceptIdx = open.filter(({ i }) => decisions[i] === "accepted").map(({ i }) => i)
  const rejectIdx = open.filter(({ i }) => decisions[i] === "rejected").map(({ i }) => i)
  const undecided = open.filter(({ i }) => !decisions[i]).length

  const apply = async () => {
    setSaving(true)
    const edits = Object.fromEntries(acceptIdx.filter((i) => titles[i] && titles[i] !== items[i].title).map((i) => [String(i), { title: titles[i] }]))
    const res = await call(reviewDraftsAction({ projectKey: g.project, generationId: g.id, accept: acceptIdx, reject: rejectIdx, edits: Object.keys(edits).length ? edits : undefined }))
    setSaving(false)
    if (!res) return
    const created = (res as { created: { key: string }[] }).created
    toast.success(created.length ? `${created.length} test case${created.length > 1 ? "s" : ""} added to ${g.project}` : "Review saved", {
      description: created.length ? `${created.map((c) => c.key).slice(0, 4).join(", ")}${created.length > 4 ? "…" : ""}${g.requirement ? `, linked to ${g.requirement.key}` : ""}` : undefined,
      action: created.length ? { label: "Open", onClick: () => router.push(`/test-cases/${created[0].key}`) } : undefined,
    })
    setDecisions({})
    reload()
  }

  const toggleSaved = async () => {
    const res = await call(updateGenerationAction({ projectKey: g.project, generationId: g.id, saved: !g.saved }), { success: g.saved ? "Removed from saved results" : "Saved to Saved AI results" })
    if (res) onChange({ ...g, saved: !g.saved })
  }

  const createSuite = async () => {
    const keys = ((g.output as { cases?: { key: string }[] })?.cases ?? []).map((c) => c.key)
    const res = await call(createSuiteAction({ projectKey: g.project, name: g.title.slice(0, 120), kind: "AI_SELECTED", testCaseKeys: keys }), { success: "AI-selected suite created" })
    if (res) router.push("/regression")
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-2 text-body-sm">
            <span className="truncate font-medium">{g.title}</span>
            <Badge variant={m.variant} dot className={cn(isWaiting(status) && "animate-pulse")}>{m.label}</Badge>
          </div>
          <span className="text-caption text-muted-foreground">
            {aiKindLabel[kind]} · {g.project}{g.requirement ? <> · <EntityKey className="text-caption">{g.requirement.key}</EntityKey></> : null} · {timeAgo(g.createdAt)}
            {items.length > 0 && ` · ${g.itemsAccepted} added · ${open.length} to review`}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={() => router.replace("/ai/studio", { scroll: false })}>Close</Button>
          {!isWaiting(status) && <Button size="sm" variant="outline" onClick={toggleSaved}>{g.saved ? <><BookmarkCheck /> Saved</> : <><Bookmark /> Save</>}</Button>}
          {canReview && open.length > 0 && (
            <>
              <Button size="sm" variant="outline" disabled={!undecided} onClick={() => setDecisions((d) => ({ ...d, ...Object.fromEntries(open.filter(({ i }) => !d[i]).map(({ i }) => [i, "accepted" as Decision])) }))}><Check /> Accept all</Button>
              <Button size="sm" loading={saving} disabled={!acceptIdx.length && !rejectIdx.length} onClick={apply}>
                {acceptIdx.length ? `Add ${acceptIdx.length} to project` : "Save review"}
              </Button>
            </>
          )}
          {kind === "regression_selection" && status !== "failed" && !isWaiting(status) && <Button size="sm" onClick={createSuite}><Repeat /> Create suite</Button>}
          {kind === "defect_draft" && status !== "failed" && !isWaiting(status) && <Button size="sm" onClick={() => setDefectOpen(true)}><Bug /> File defect</Button>}
        </div>
      </div>

      {isWaiting(status) ? (
        <div className="flex flex-col gap-3 rounded-xl border border-dashed border-border p-5">
          <p className="text-body-sm text-muted-foreground">Waiting for the AI. This page checks every few seconds and shows results as soon as they land.</p>
          <div className="h-3 w-2/3 animate-[shimmer_1.6s_infinite] rounded bg-gradient-to-r from-muted via-accent to-muted bg-[length:200%_100%]" />
          <div className="h-3 w-1/3 animate-[shimmer_1.6s_infinite] rounded bg-gradient-to-r from-muted via-accent to-muted bg-[length:200%_100%]" />
        </div>
      ) : status === "failed" ? (
        <div className="rounded-xl border border-danger/30 bg-danger/8 p-4 text-body-sm text-danger-foreground">{g.error ?? "The generation failed. Try again with more context."}</div>
      ) : items.length > 0 ? (
        <div className="flex flex-col gap-2">
          {!canReview && <p className="text-caption text-muted-foreground">You can view these drafts. QA leads and engineers accept them into the project.</p>}
          <AnimatePresence initial={false}>
            {items.map((r, i) => {
              const state: "added" | "rejected" | Decision | "pending" = r.acceptedKey ? "added" : r.rejected ? "rejected" : (decisions[i] as Decision | undefined) ?? "pending"
              const title = titles[i] ?? r.title
              return (
                <motion.div
                  key={i}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: state === "rejected" ? 0.5 : 1, y: 0 }}
                  className={cn("rounded-xl border bg-card shadow-card transition-colors", state === "accepted" || state === "added" ? "border-success/40" : "border-border")}
                >
                  <div className="flex items-start gap-3 p-4">
                    <button onClick={() => setExpanded((e) => (e === i ? null : i))} aria-expanded={expanded === i} aria-label="Show steps" className="mt-0.5 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50">
                      <ChevronDown className={cn("size-4 transition-transform", expanded === i && "rotate-180")} />
                    </button>
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      {editing === i ? (
                        <Input
                          autoFocus
                          defaultValue={title}
                          onBlur={(e) => { const v = e.target.value.trim(); if (v) setTitles((t) => ({ ...t, [i]: v })); setEditing(null) }}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") (e.target as HTMLInputElement).blur() }}
                          aria-label="Edit title"
                        />
                      ) : (
                        <span className={cn("text-body-sm font-medium", state === "rejected" && "line-through")}>{title}</span>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                        <Badge variant="neutral" className="capitalize">{lower(r.type)}</Badge>
                        <PriorityLabel priority={lower(r.priority) as PriorityKey} />
                        <span className="tabular-nums">{r.steps.length} step{r.steps.length > 1 ? "s" : ""}</span>
                        {r.rationale && <span className="truncate">{r.rationale}</span>}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {state === "added" ? (
                        <Button size="sm" variant="ghost" asChild><Link href={`/test-cases/${r.acceptedKey}`}><Check className="text-success" /> {r.acceptedKey}</Link></Button>
                      ) : state === "rejected" && r.rejected ? (
                        <Badge variant="neutral">Rejected</Badge>
                      ) : !canReview ? null : state === "pending" ? (
                        <>
                          <Button size="icon-sm" variant="ghost" aria-label="Edit title" onClick={() => setEditing(i)}><Pencil /></Button>
                          <Button size="icon-sm" variant="ghost" aria-label="Reject" onClick={() => setDecisions((d) => ({ ...d, [i]: "rejected" }))}><X /></Button>
                          <Button size="sm" variant="soft" onClick={() => setDecisions((d) => ({ ...d, [i]: "accepted" }))}><Check /> Accept</Button>
                        </>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={() => setDecisions((d) => { const n = { ...d }; delete n[i]; return n })}>
                          {state === "accepted" ? <><Check className="text-success" /> Accepted</> : "Rejected"} · Undo
                        </Button>
                      )}
                    </div>
                  </div>
                  <AnimatePresence initial={false}>
                    {expanded === i && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-border">
                        {r.preconditions && <p className="px-4 pt-2.5 text-caption text-muted-foreground">Preconditions: {r.preconditions}</p>}
                        <ol>
                          {r.steps.map((s, j) => (
                            <li key={j} className="grid grid-cols-[24px_1fr_1fr] gap-3 px-4 py-2.5 text-body-sm odd:bg-muted/30">
                              <span className="font-mono text-caption text-subtle-foreground">{j + 1}</span>
                              <span>{s.action}</span>
                              <span className="text-muted-foreground">{s.expectedResult}</span>
                            </li>
                          ))}
                        </ol>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card p-4 shadow-card"><GenerationOutput g={g} /></div>
      )}

      {g.input?.instructions && (
        <details className="rounded-lg border border-border px-3 py-2 text-caption text-muted-foreground">
          <summary className="cursor-pointer">Instructions sent</summary>
          <p className="mt-1 whitespace-pre-wrap">{g.input.instructions}</p>
        </details>
      )}

      {kind === "defect_draft" && (
        <CreateDefectDialog open={defectOpen} onOpenChange={setDefectOpen} defaultProject={g.project} prefill={{ title: String((g.output as { title?: string })?.title ?? ""), requirementKey: g.requirement?.key }} />
      )}
    </>
  )
}
