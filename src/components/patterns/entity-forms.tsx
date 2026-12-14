"use client"

import * as React from "react"
import { Plus, Trash2, GripVertical } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field } from "@/components/patterns/primitives"
import { PriorityLabel, SeverityBadge } from "@/components/patterns/status"
import { useRouter } from "next/navigation"
import { useWorkspace } from "@/components/shell/workspace"
import { call } from "@/lib/action-client"
import { createTestCaseAction } from "@/modules/test-cases/actions"
import { createDefectAction } from "@/modules/defects/actions"

/**
 * Create dialogs shared by list pages, detail pages and the command palette.
 * They validate locally, then call the module's server action and refresh the page.
 */

function ProjectSelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
  const { projects } = useWorkspace()
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {projects.map((p) => (
          <SelectItem key={p.key} value={p.key}>
            <span className="size-2 rounded-full" style={{ background: p.color }} /> {p.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function PrioritySelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(["critical", "high", "medium", "low"] as const).map((p) => (
          <SelectItem key={p} value={p}>
            <PriorityLabel priority={p} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// ---------------------------------------------------------------- Test case
export function CreateTestCaseDialog({ open, onOpenChange, defaultProject, requirementKey }: { open: boolean; onOpenChange: (v: boolean) => void; defaultProject?: string; requirementKey?: string }) {
  const router = useRouter()
  const { projects } = useWorkspace()
  const [pre, setPre] = React.useState("")
  const [title, setTitle] = React.useState("")
  const [project, setProject] = React.useState(defaultProject ?? projects[0]?.key ?? "")
  const [priority, setPriority] = React.useState("medium")
  const [type, setType] = React.useState("functional")
  const [steps, setSteps] = React.useState([{ action: "", expected: "" }])
  const [error, setError] = React.useState<string>()
  const [saving, setSaving] = React.useState(false)

  const reset = () => {
    setTitle("")
    setSteps([{ action: "", expected: "" }])
    setPre("")
    setError(undefined)
  }

  async function save() {
    if (title.trim().length < 3) {
      setError("Give the case a descriptive title.")
      return
    }
    const filled = steps.filter((s) => s.action.trim() && s.expected.trim())
    if (!filled.length) {
      setError("Add at least one step with an action and an expected result.")
      return
    }
    setSaving(true)
    const res = await call(
      createTestCaseAction({
        projectKey: project,
        title: title.trim(),
        preconditions: pre.trim() || undefined,
        priority: priority.toUpperCase(),
        type: type.toUpperCase(),
        steps: filled.map((s) => ({ action: s.action.trim(), expectedResult: s.expected.trim() })),
        requirementKeys: requirementKey ? [requirementKey] : [],
      }),
      { success: (d: { key: string }) => `${d.key} created` }
    )
    setSaving(false)
    if (!res) return
    reset()
    onOpenChange(false)
    router.refresh()
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v) }}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New test case</DialogTitle>
          <DialogDescription>Describe the behaviour under test. New cases start as drafts.</DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1">
          <Field label="Title" htmlFor="tc-title" required error={error}>
            <Input id="tc-title" value={title} onChange={(e) => { setTitle(e.target.value); setError(undefined) }} aria-invalid={!!error} placeholder="Refund exceeding captured amount is rejected" autoFocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Project" htmlFor="tc-project"><ProjectSelect id="tc-project" value={project} onChange={setProject} /></Field>
            <Field label="Priority" htmlFor="tc-priority"><PrioritySelect id="tc-priority" value={priority} onChange={setPriority} /></Field>
            <Field label="Type" htmlFor="tc-type">
              <Select value={type} onValueChange={setType}>
                <SelectTrigger id="tc-type" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["functional", "negative", "boundary", "security", "performance", "accessibility", "usability"].map((t) => (
                    <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Preconditions" htmlFor="tc-pre" optional>
            <Textarea id="tc-pre" value={pre} onChange={(e) => setPre(e.target.value)} placeholder="User is signed in as a merchant admin…" />
          </Field>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-body-sm font-medium">Steps</span>
            </div>
            {steps.map((s, i) => (
              <div key={i} className="group grid grid-cols-[16px_20px_1fr_1fr_28px] items-start gap-2">
                <GripVertical className="mt-2 size-4 text-subtle-foreground" aria-hidden />
                <span className="mt-1.5 font-mono text-caption text-muted-foreground">{i + 1}</span>
                <Input aria-label={`Step ${i + 1} action`} placeholder="Action" value={s.action} onChange={(e) => setSteps((xs) => xs.map((x, j) => (j === i ? { ...x, action: e.target.value } : x)))} />
                <Input aria-label={`Step ${i + 1} expected result`} placeholder="Expected result" value={s.expected} onChange={(e) => setSteps((xs) => xs.map((x, j) => (j === i ? { ...x, expected: e.target.value } : x)))} />
                <Button size="icon-sm" variant="ghost" aria-label={`Remove step ${i + 1}`} disabled={steps.length === 1} onClick={() => setSteps((xs) => xs.filter((_, j) => j !== i))}>
                  <Trash2 />
                </Button>
              </div>
            ))}
            <Button size="sm" variant="ghost" className="self-start" onClick={() => setSteps((xs) => [...xs, { action: "", expected: "" }])}>
              <Plus /> Add step
            </Button>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} loading={saving}>Create test case</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Defect
export function CreateDefectDialog({
  open,
  onOpenChange,
  defaultProject,
  prefill,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  defaultProject?: string
  prefill?: { title?: string; linkedCase?: string; executionId?: string; requirementKey?: string }
}) {
  const router = useRouter()
  const { projects, people } = useWorkspace()
  const [title, setTitle] = React.useState(prefill?.title ?? "")
  const [project, setProject] = React.useState(defaultProject ?? projects[0]?.key ?? "")
  const [severity, setSeverity] = React.useState("major")
  const [priority, setPriority] = React.useState("medium")
  const [assignee, setAssignee] = React.useState("none")
  const [steps, setSteps] = React.useState("")
  const [expected, setExpected] = React.useState("")
  const [actual, setActual] = React.useState("")
  const [error, setError] = React.useState<string>()
  const [saving, setSaving] = React.useState(false)
  const [seenOpen, setSeenOpen] = React.useState(open)
  if (seenOpen !== open) {
    setSeenOpen(open)
    if (open && prefill?.title) setTitle(prefill.title)
  }

  async function save() {
    if (title.trim().length < 3) {
      setError("Summarise the problem in a few words.")
      return
    }
    setSaving(true)
    const res = await call(
      createDefectAction({
        projectKey: project,
        title: title.trim(),
        severity: severity.toUpperCase(),
        priority: priority.toUpperCase(),
        assigneeId: assignee === "none" ? undefined : assignee,
        stepsToReproduce: steps.split("\n").map((s) => s.replace(/^\s*\d+[.)]\s*/, "").trim()).filter(Boolean),
        expectedResult: expected.trim() || undefined,
        actualResult: actual.trim() || undefined,
        testCaseKey: prefill?.linkedCase,
        executionId: prefill?.executionId,
        requirementKey: prefill?.requirementKey,
      }),
      { success: (d: { key: string }) => `${d.key} reported` }
    )
    setSaving(false)
    if (!res) return
    setTitle("")
    setSteps("")
    setExpected("")
    setActual("")
    onOpenChange(false)
    router.refresh()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Report a defect</DialogTitle>
          <DialogDescription>{prefill?.linkedCase ? `Linked to ${prefill.linkedCase}.` : "Describe what went wrong and how to see it again."}</DialogDescription>
        </DialogHeader>
        <div className="grid max-h-[65vh] gap-4 overflow-y-auto pr-1">
          <Field label="Summary" htmlFor="df-title" required error={error}>
            <Input id="df-title" value={title} onChange={(e) => { setTitle(e.target.value); setError(undefined) }} aria-invalid={!!error} placeholder="Refund button enabled for already-refunded charge" autoFocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Project" htmlFor="df-project"><ProjectSelect id="df-project" value={project} onChange={setProject} /></Field>
            <Field label="Assignee" htmlFor="df-assignee">
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger id="df-assignee" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {people.filter((u) => u.status === "active").map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Severity" htmlFor="df-sev">
              <Select value={severity} onValueChange={setSeverity}>
                <SelectTrigger id="df-sev" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["blocker", "critical", "major", "minor", "trivial"] as const).map((s) => (
                    <SelectItem key={s} value={s}><SeverityBadge severity={s} /></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Priority" htmlFor="df-priority"><PrioritySelect id="df-priority" value={priority} onChange={setPriority} /></Field>
          </div>
          <Field label="Steps to reproduce" htmlFor="df-steps" hint="One step per line. Include environment, data and request IDs where possible." optional>
            <Textarea id="df-steps" value={steps} onChange={(e) => setSteps(e.target.value)} className="min-h-24" placeholder={"Sign in as merchant admin\nRefund charge ch_123 fully\nObserve the Refund button"} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Expected" htmlFor="df-expected" optional><Textarea id="df-expected" value={expected} onChange={(e) => setExpected(e.target.value)} /></Field>
            <Field label="Actual" htmlFor="df-actual" optional><Textarea id="df-actual" value={actual} onChange={(e) => setActual(e.target.value)} /></Field>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} loading={saving}>Report defect</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}