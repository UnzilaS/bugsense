"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { Sparkles, Wand2, Check, X, ChevronDown, Bookmark, FlaskConical, ShieldAlert, FileSearch, Bug, Repeat, Gauge, Square, Pencil, RotateCcw } from "lucide-react"

import { cn } from "@/lib/utils"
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
import { requirements } from "@/mocks/data"

const modes = [
  { id: "test_cases", label: "Test cases", icon: FlaskConical, hint: "Full cases with steps from a requirement" },
  { id: "edge_cases", label: "Edge cases", icon: ShieldAlert, hint: "Boundaries, negatives and abuse paths" },
  { id: "requirement_review", label: "Requirement review", icon: FileSearch, hint: "Find gaps and ambiguity before testing" },
  { id: "defect_draft", label: "Defect report", icon: Bug, hint: "Turn notes or logs into a clean report" },
  { id: "regression_selection", label: "Regression scope", icon: Repeat, hint: "Rank cases by change impact" },
  { id: "risk_analysis", label: "Release risk", icon: Gauge, hint: "Score risk areas for a release" },
] as const
type Mode = (typeof modes)[number]["id"]

type Result = { id: string; title: string; type: string; priority: PriorityKey; confidence: number; steps: { action: string; expected: string }[]; state: "pending" | "accepted" | "rejected" }

// Sample output only. Real generation will call the AI service from the backend.
function sampleResults(mode: Mode, source: string): Omit<Result, "id" | "state">[] {
  const t = source.toLowerCase().includes("refund") ? "refund" : source.toLowerCase().includes("3-d") || source.toLowerCase().includes("3ds") ? "3DS challenge" : "the feature"
  if (mode === "requirement_review")
    return [
      { title: "Acceptance criteria do not define the error shown on timeout", type: "Gap", priority: "high", confidence: 0.88, steps: [{ action: "Add a criterion for the timeout state", expected: "Message text and retry behaviour are specified" }] },
      { title: "“Quickly” is not measurable", type: "Ambiguity", priority: "medium", confidence: 0.81, steps: [{ action: "Replace with a target, e.g. p95 under 2 s", expected: "Performance can be tested" }] },
      { title: "No rule for users without the Refunds permission", type: "Gap", priority: "high", confidence: 0.77, steps: [{ action: "Specify the 403 behaviour and UI state", expected: "Negative case can be written" }] },
    ]
  return [
    { title: `Happy path: complete ${t} with valid data`, type: "Functional", priority: "critical", confidence: 0.94, steps: [{ action: "Open the flow as a verified merchant", expected: "Form loads with defaults" }, { action: "Submit with valid input", expected: "Success confirmation within 2 s" }, { action: "Check the ledger entry", expected: "Entry matches amount and currency" }] },
    { title: `Reject ${t} when amount exceeds the captured total`, type: "Negative", priority: "high", confidence: 0.91, steps: [{ action: "Enter amount captured + 0.01", expected: "Inline error, submit disabled" }, { action: "Call the API directly with the same amount", expected: "422 with code amount_exceeds_capture" }] },
    { title: `Boundary: ${t} with exactly the minimum amount (0.01)`, type: "Boundary", priority: "medium", confidence: 0.87, steps: [{ action: "Enter 0.01", expected: "Accepted and processed" }, { action: "Enter 0.00", expected: "Rejected with validation message" }] },
    { title: `Concurrent ${t} requests with the same idempotency key`, type: "Negative", priority: "high", confidence: 0.84, steps: [{ action: "Send two identical requests within 50 ms", expected: "Exactly one is processed" }, { action: "Compare both responses", expected: "Second returns the first result" }] },
    { title: `${t[0].toUpperCase() + t.slice(1)} is blocked for read-only roles`, type: "Security", priority: "high", confidence: 0.82, steps: [{ action: "Sign in as a Viewer", expected: "Action is hidden" }, { action: "Call the endpoint with a Viewer token", expected: "403 Forbidden" }] },
    { title: `Screen reader announces ${t} result`, type: "Accessibility", priority: "low", confidence: 0.73, steps: [{ action: "Complete the flow with NVDA on", expected: "Result is announced via a live region" }] },
    { title: `${t[0].toUpperCase() + t.slice(1)} survives a network drop mid-request`, type: "Resilience", priority: "medium", confidence: 0.69, steps: [{ action: "Throttle to offline after submit", expected: "Pending state shown, no duplicate on retry" }] },
  ]
}

export function AiStudioView() {
  const router = useRouter()
  const [mode, setMode] = React.useState<Mode>("test_cases")
  const [reqKey, setReqKey] = React.useState(requirements[2].key)
  const [text, setText] = React.useState("")
  const [count, setCount] = React.useState("7")
  const [opts, setOpts] = React.useState({ negative: true, boundary: true, security: true, accessibility: false })
  const [results, setResults] = React.useState<Result[]>([])
  const [running, setRunning] = React.useState(false)
  const [expanded, setExpanded] = React.useState<string | null>(null)
  const [editing, setEditing] = React.useState<string | null>(null)
  const timer = React.useRef<ReturnType<typeof setInterval>>(undefined)
  const req = requirements.find((r) => r.key === reqKey)!
  const source = text.trim() || `${req.key} ${req.title}`

  const stop = React.useCallback(() => {
    clearInterval(timer.current)
    setRunning(false)
  }, [])

  const generate = React.useCallback(() => {
    if (mode === "defect_draft" && !text.trim()) {
      toast.warning("Paste notes or logs first", { description: "Defect drafts are written from what you observed." })
      return
    }
    const all = sampleResults(mode, source)
      .filter((r) => (opts.negative || r.type !== "Negative") && (opts.boundary || r.type !== "Boundary") && (opts.security || r.type !== "Security") && (opts.accessibility || r.type !== "Accessibility"))
      .slice(0, Number(count))
    setResults([])
    setExpanded(null)
    setRunning(true)
    let i = 0
    timer.current = setInterval(() => {
      if (i >= all.length) {
        stop()
        toast.success(`${all.length} suggestions ready`, { description: "Review each one, then accept to add it to the project." })
        return
      }
      const item = all[i]
      setResults((r) => [...r, { ...item, id: `g${Date.now()}${i}`, state: "pending" }])
      i++
    }, 520)
  }, [mode, text, source, opts, count, stop])

  React.useEffect(() => () => clearInterval(timer.current), [])
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault()
        if (!running) generate()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [generate, running])

  const setState = (id: string, state: Result["state"]) => setResults((r) => r.map((x) => (x.id === id ? { ...x, state } : x)))
  const accepted = results.filter((r) => r.state === "accepted").length
  const pending = results.filter((r) => r.state === "pending").length

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={<span className="inline-flex items-center gap-1.5 text-primary"><Sparkles className="size-3" /> AI</span>}
        title="AI Testing Studio"
        description="Generate test cases, edge cases and reviews from your requirements. Nothing is added until you accept it."
        className="pb-0"
      />

      <div className="grid gap-5 xl:grid-cols-[400px_minmax(0,1fr)]">
        {/* input */}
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

          <Field label="Source requirement" htmlFor="ai-req">
            <Select value={reqKey} onValueChange={setReqKey}>
              <SelectTrigger id="ai-req" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{requirements.map((r) => <SelectItem key={r.key} value={r.key}><span className="font-mono text-caption text-muted-foreground">{r.key}</span> <span className="truncate">{r.title}</span></SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label={mode === "defect_draft" ? "Notes, logs or steps you saw" : "Extra context"} htmlFor="ai-text" optional={mode !== "defect_draft"} hint="Overrides the requirement when filled.">
            <Textarea id="ai-text" value={text} onChange={(e) => setText(e.target.value)} className="min-h-24" placeholder={mode === "defect_draft" ? "Paste console output, steps, screenshots notes…" : "e.g. EU issuers only, timeout is 10 minutes"} />
          </Field>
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
              <SelectContent>{["3", "5", "7"].map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          {running ? (
            <Button variant="outline" onClick={stop}><Square /> Stop generating</Button>
          ) : (
            <Button onClick={generate}><Wand2 /> Generate <Kbd className="ml-1 border-primary-foreground/20 bg-transparent text-primary-foreground/80">Ctrl ↵</Kbd></Button>
          )}
          <p className="text-caption text-subtle-foreground">Uses about 1.2k credits per run. Sample output while the AI service is being connected.</p>
        </div>

        {/* output */}
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-body-sm">
              <span className="font-medium">Results</span>
              {results.length > 0 && <span className="text-muted-foreground tabular-nums">{accepted} accepted · {pending} to review</span>}
              {running && <Badge variant="default" dot className="animate-pulse">Generating</Badge>}
            </div>
            {results.length > 0 && !running && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="ghost" onClick={() => { setResults([]); toast("Results cleared") }}><RotateCcw /> Clear</Button>
                <Button size="sm" variant="outline" onClick={() => toast.success("Saved to Saved AI Results", { action: { label: "View", onClick: () => router.push("/ai/saved") } })}><Bookmark /> Save</Button>
                <Button size="sm" variant="outline" disabled={!pending} onClick={() => setResults((r) => r.map((x) => (x.state === "pending" ? { ...x, state: "accepted" } : x)))}><Check /> Accept all</Button>
                <Button size="sm" disabled={!accepted} onClick={() => toast.success(`${accepted} test cases added to ${req.project}`, { description: `Linked to ${req.key} as drafts.`, action: { label: "Open", onClick: () => router.push("/test-cases") } })}>Add {accepted || ""} to project</Button>
              </div>
            )}
          </div>

          {results.length === 0 && !running ? (
            <EmptyState icon={Sparkles} title="Ready when you are" description={`Pick what to generate, choose a requirement, then press Generate. Try ${req.key}: “${req.title}”.`} primaryAction={<Button size="sm" onClick={generate}><Wand2 /> Generate</Button>} className="py-24" />
          ) : (
            <div className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {results.map((r) => (
                  <motion.div
                    key={r.id}
                    layout
                    initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
                    animate={{ opacity: r.state === "rejected" ? 0.5 : 1, y: 0, filter: "blur(0px)" }}
                    className={cn("rounded-xl border bg-card shadow-card transition-colors", r.state === "accepted" ? "border-success/40" : "border-border")}
                  >
                    <div className="flex items-start gap-3 p-4">
                      <button onClick={() => setExpanded((e) => (e === r.id ? null : r.id))} aria-expanded={expanded === r.id} aria-label="Show steps" className="mt-0.5 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50">
                        <ChevronDown className={cn("size-4 transition-transform", expanded === r.id && "rotate-180")} />
                      </button>
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        {editing === r.id ? (
                          <Input
                            autoFocus
                            defaultValue={r.title}
                            onBlur={(e) => { setResults((s) => s.map((x) => (x.id === r.id ? { ...x, title: e.target.value } : x))); setEditing(null) }}
                            onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") (e.target as HTMLInputElement).blur() }}
                            aria-label="Edit title"
                          />
                        ) : (
                          <span className={cn("text-body-sm font-medium", r.state === "rejected" && "line-through")}>{r.title}</span>
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                          <Badge variant="neutral">{r.type}</Badge>
                          <PriorityLabel priority={r.priority} />
                          <span className="tabular-nums">{r.steps.length} step{r.steps.length > 1 ? "s" : ""}</span>
                          <span className="flex items-center gap-1.5">
                            <span className="h-1 w-12 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${r.confidence * 100}%` }} /></span>
                            <span className="tabular-nums">{Math.round(r.confidence * 100)}% confidence</span>
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        {r.state === "pending" ? (
                          <>
                            <Button size="icon-sm" variant="ghost" aria-label="Edit" onClick={() => setEditing(r.id)}><Pencil /></Button>
                            <Button size="icon-sm" variant="ghost" aria-label="Reject" onClick={() => setState(r.id, "rejected")}><X /></Button>
                            <Button size="sm" variant="soft" onClick={() => setState(r.id, "accepted")}><Check /> Accept</Button>
                          </>
                        ) : (
                          <Button size="sm" variant="ghost" onClick={() => setState(r.id, "pending")}>
                            {r.state === "accepted" ? <><Check className="text-success" /> Accepted</> : "Rejected"} · Undo
                          </Button>
                        )}
                      </div>
                    </div>
                    <AnimatePresence initial={false}>
                      {expanded === r.id && (
                        <motion.ol initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-border">
                          {r.steps.map((s, i) => (
                            <li key={i} className="grid grid-cols-[24px_1fr_1fr] gap-3 px-4 py-2.5 text-body-sm odd:bg-muted/30">
                              <span className="font-mono text-caption text-subtle-foreground">{i + 1}</span>
                              <span>{s.action}</span>
                              <span className="text-muted-foreground">{s.expected}</span>
                            </li>
                          ))}
                        </motion.ol>
                      )}
                    </AnimatePresence>
                  </motion.div>
                ))}
              </AnimatePresence>
              {running && (
                <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border p-4">
                  <div className="h-3 w-2/3 animate-[shimmer_1.6s_infinite] rounded bg-gradient-to-r from-muted via-accent to-muted bg-[length:200%_100%]" />
                  <div className="h-3 w-1/3 animate-[shimmer_1.6s_infinite] rounded bg-gradient-to-r from-muted via-accent to-muted bg-[length:200%_100%]" />
                </div>
              )}
              <div className="mt-1 flex items-center gap-2 text-caption text-subtle-foreground">
                Source <EntityKey className="text-caption">{text.trim() ? "custom context" : req.key}</EntityKey>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
