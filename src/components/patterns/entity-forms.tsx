"use client"

import * as React from "react"
import { toast } from "sonner"
import { Sparkles, Plus, Trash2, GripVertical } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field } from "@/components/patterns/primitives"
import { PriorityLabel, SeverityBadge } from "@/components/patterns/status"
import { projects, users } from "@/mocks/data"

/**
 * Create dialogs shared by list pages, detail pages and the command palette.
 * They validate locally and report success with a toast. No data is persisted
 * until the backend modules exist.
 */

function ProjectSelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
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
export function CreateTestCaseDialog({ open, onOpenChange, defaultProject = "PAY" }: { open: boolean; onOpenChange: (v: boolean) => void; defaultProject?: string }) {
  const [title, setTitle] = React.useState("")
  const [project, setProject] = React.useState(defaultProject)
  const [priority, setPriority] = React.useState("medium")
  const [type, setType] = React.useState("functional")
  const [steps, setSteps] = React.useState([{ action: "", expected: "" }])
  const [error, setError] = React.useState<string>()
  const [saving, setSaving] = React.useState(false)

  const reset = () => {
    setTitle("")
    setSteps([{ action: "", expected: "" }])
    setError(undefined)
  }

  async function save() {
    if (title.trim().length < 8) {
      setError("Give the case a descriptive title (at least 8 characters).")
      return
    }
    setSaving(true)
    await new Promise((r) => setTimeout(r, 600))
    setSaving(false)
    toast.success("Test case created", { description: `${project}-TC-${272 + Math.floor(Math.random() * 20)} · ${title}` })
    reset()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v) }}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New test case</DialogTitle>
          <DialogDescription>Describe the behaviour under test. You can refine steps later or let AI draft them.</DialogDescription>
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
            <Textarea id="tc-pre" placeholder="User is signed in as a merchant admin…" />
          </Field>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-body-sm font-medium">Steps</span>
              <Button
                size="xs"
                variant="soft"
                onClick={() => {
                  if (!title.trim()) {
                    setError("Add a title first so AI knows what to draft.")
                    return
                  }
                  setSteps([
                    { action: "Open the flow described in the title on Staging", expected: "Page loads without errors" },
                    { action: "Enter boundary and invalid inputs", expected: "Validation messages appear inline" },
                    { action: "Submit the request", expected: "Result matches the acceptance criteria" },
                  ])
                  toast.success("AI drafted 3 steps", { description: "Review before saving." })
                }}
              >
                <Sparkles /> Draft with AI
              </Button>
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
  defaultProject = "PAY",
  prefill,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  defaultProject?: string
  prefill?: { title?: string; linkedCase?: string }
}) {
  const [title, setTitle] = React.useState(prefill?.title ?? "")
  const [project, setProject] = React.useState(defaultProject)
  const [severity, setSeverity] = React.useState("major")
  const [assignee, setAssignee] = React.useState("u3")
  const [desc, setDesc] = React.useState("")
  const [error, setError] = React.useState<string>()
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open && prefill?.title) setTitle(prefill.title)
  }, [open, prefill?.title])

  async function save() {
    if (title.trim().length < 8) {
      setError("Summarise the problem in at least 8 characters.")
      return
    }
    setSaving(true)
    await new Promise((r) => setTimeout(r, 600))
    setSaving(false)
    toast.success("Defect reported", { description: `${project}-D-${60 + Math.floor(Math.random() * 20)} assigned to ${users.find((u) => u.id === assignee)?.name}` })
    setTitle("")
    setDesc("")
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Report a defect</DialogTitle>
          <DialogDescription>
            {prefill?.linkedCase ? `Linked to ${prefill.linkedCase}. ` : ""}AI checks for duplicates before you submit.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Summary" htmlFor="df-title" required error={error}>
            <Input id="df-title" value={title} onChange={(e) => { setTitle(e.target.value); setError(undefined) }} aria-invalid={!!error} placeholder="Refund button enabled for already-refunded charge" autoFocus />
          </Field>
          {title.toLowerCase().includes("refund") && (
            <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/8 p-3 text-caption">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-warning" />
              <span className="text-foreground">
                Possible duplicate: <span className="font-mono">PAY-D-54</span> “Refund button enabled for already-refunded charge” (89% similar).
              </span>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Project" htmlFor="df-project"><ProjectSelect id="df-project" value={project} onChange={setProject} /></Field>
            <Field label="Severity" htmlFor="df-sev">
              <Select value={severity} onValueChange={setSeverity}>
                <SelectTrigger id="df-sev" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["critical", "major", "minor", "trivial"] as const).map((s) => (
                    <SelectItem key={s} value={s}><SeverityBadge severity={s} /></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Assignee" htmlFor="df-assignee">
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger id="df-assignee" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {users.filter((u) => u.status === "active").map((u) => (
                    <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Steps to reproduce" htmlFor="df-desc" hint="Include environment, data and request IDs where possible.">
            <Textarea id="df-desc" value={desc} onChange={(e) => setDesc(e.target.value)} className="min-h-24" placeholder={"1. Sign in as merchant admin\n2. Refund charge ch_123 fully\n3. Observe the Refund button"} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} loading={saving}>Report defect</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
