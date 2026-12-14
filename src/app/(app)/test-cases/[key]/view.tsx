"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "motion/react"
import { toast } from "sonner"
import { Play, Pencil, Copy, MoreHorizontal, Trash2, Sparkles, Bug, FileText, History, Plus, Check, X, ArrowLeft, GripVertical, Share2, Archive, Repeat } from "lucide-react"

import { timeAgo, formatDuration, formatDate } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardAction } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { UserAvatar } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { EntityKey, PriorityLabel, RunStatusBadge, AutomationLabel, DefectStatusBadge, SeverityBadge, type RunStatusKey, type DefectStatusKey, type SeverityKey, type PriorityKey } from "@/components/patterns/status"
import { CreateDefectDialog } from "@/components/patterns/entity-forms"
import { useWorkspace, toPerson } from "@/components/shell/workspace"
import { call } from "@/lib/action-client"
import { createTestCaseAction, deleteTestCaseAction, updateTestCaseAction } from "@/modules/test-cases/actions"
import { requestGenerationAction } from "@/modules/ai/actions"
import type { getTestCase } from "@/modules/test-cases/queries"

type Raw = Awaited<ReturnType<typeof getTestCase>>
type Dates<T, K extends keyof T> = Omit<T, K> & { [P in K]: null extends T[P] ? string | null : string }
/** getTestCase's DTO after JSON (dates as strings), plus the project key. */
export type TestCaseDetail = Omit<Raw, "createdAt" | "updatedAt" | "versions" | "history"> & {
  project: string
  createdAt: string
  updatedAt: string
  versions: Dates<Raw["versions"][number], "createdAt">[]
  history: Dates<Raw["history"][number], "executedAt">[]
}
type Step = { action: string; expected: string; testData: string }

const low = <T extends string>(v: string) => v.toLowerCase() as T
const person = (r: { id: string; name: string; initials: string; avatarUrl?: string | null } | null) => (r ? toPerson(r) : null)

function Prop({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-center gap-2 py-1.5 text-body-sm">
      <span className="text-muted-foreground">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function TestCaseDetailView({ tc }: { tc: TestCaseDetail }) {
  const router = useRouter()
  const { people } = useWorkspace()
  const canEdit = !!tc.can["testcase:edit"]
  const steps: Step[] = tc.steps.map((s) => ({ action: s.action, expected: s.expectedResult, testData: s.testData ?? "" }))
  const [editing, setEditing] = React.useState(false)
  const [draft, setDraft] = React.useState<Step[]>(steps)
  const [pre, setPre] = React.useState(tc.preconditions ?? "")
  const [note, setNote] = React.useState("")
  const [saving, setSaving] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  const [defectOpen, setDefectOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const owner = person(tc.owner)
  const status = low<"draft" | "ready" | "deprecated">(tc.status)
  const lastRun: RunStatusKey = tc.history[0] ? low(tc.history[0].status) : "untested"
  const executed = tc.history.filter((h) => h.status !== "UNTESTED")
  const passRate = executed.length ? Math.round((executed.filter((h) => h.status === "PASSED").length / executed.length) * 100) : null

  const update = async (input: Record<string, unknown>, success: string) => {
    setPending(true)
    const res = await call(updateTestCaseAction({ projectKey: tc.project, key: tc.key, ...input }), { success })
    setPending(false)
    if (res) router.refresh()
    return !!res
  }

  const saveSteps = async () => {
    const filled = draft.filter((s) => s.action.trim() && s.expected.trim())
    if (!filled.length) return toast.error("Keep at least one step with an action and an expected result.")
    setSaving(true)
    const ok = await update(
      {
        steps: filled.map((s) => ({ action: s.action.trim(), expectedResult: s.expected.trim(), testData: s.testData.trim() || null })),
        preconditions: pre.trim() || null,
        changeNote: note.trim() || undefined,
      },
      `Saved as v${tc.version + 1}`
    )
    setSaving(false)
    if (ok) {
      setEditing(false)
      setNote("")
    }
  }

  const duplicate = async () => {
    const res = await call(
      createTestCaseAction({
        projectKey: tc.project,
        title: `${tc.title} (copy)`.slice(0, 200),
        preconditions: tc.preconditions ?? undefined,
        testData: tc.testData ?? undefined,
        steps: tc.steps.map((s) => ({ action: s.action, expectedResult: s.expectedResult, testData: s.testData ?? undefined })),
        type: tc.type,
        priority: tc.priority,
        automation: tc.automation,
        module: tc.module ?? undefined,
        folder: tc.folder ?? undefined,
        tags: tc.tags,
        requirementKeys: tc.requirements.map((r) => r.key),
      }),
      { success: (d: { key: string }) => `Duplicated as ${d.key}` }
    )
    if (res) router.push(`/test-cases/${(res as { key: string }).key}`)
  }

  const generateVariants = async () => {
    const res = await call(requestGenerationAction({ projectKey: tc.project, kind: "EDGE_CASES", title: `Edge cases for ${tc.key}`, requirementKey: tc.requirements[0]?.key, instructions: `Suggest negative and boundary variants of test case ${tc.key}: ${tc.title}` }))
    if (res) toast.success("Generation queued", { description: "Drafts appear in AI history for review.", action: { label: "Open history", onClick: () => router.push("/ai/history") } })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Link href="/test-cases" className="inline-flex w-fit items-center gap-1.5 text-body-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Test cases
        </Link>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <EntityKey className="text-body-sm">{tc.key}</EntityKey>
              <Badge variant="outline">v{tc.version}</Badge>
              <Badge variant={status === "ready" ? "success" : status === "draft" ? "neutral" : "warning"} className="capitalize">{status}</Badge>
              {tc.source === "AI" && <Badge variant="default"><Sparkles /> AI generated</Badge>}
              {tc.needsReview && <Badge variant="info">Needs review</Badge>}
              {tc.isRegression && <Badge variant="neutral"><Repeat /> Regression</Badge>}
              {tc.flaky && <Badge variant="warning">Flaky</Badge>}
            </div>
            <h1 className="text-heading-1">{tc.title}</h1>
            <p className="text-body text-muted-foreground">
              {[tc.module, tc.folder, `updated ${timeAgo(tc.updatedAt)}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => { navigator.clipboard?.writeText(window.location.href); toast.success("Link copied") }}><Share2 /> Share</Button>
            {canEdit && <Button variant="outline" size="sm" onClick={() => { setDraft(steps.length ? steps : [{ action: "", expected: "", testData: "" }]); setPre(tc.preconditions ?? ""); setEditing(true) }}><Pencil /> Edit steps</Button>}
            {tc.can["execution:execute"] && <Button size="sm" onClick={() => router.push(`/test-execution?case=${tc.key}`)}><Play /> Run test</Button>}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon-sm" aria-label="More actions"><MoreHorizontal /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canEdit && <DropdownMenuItem onSelect={duplicate}><Copy /> Duplicate</DropdownMenuItem>}
                {tc.can["defect:create"] && <DropdownMenuItem onSelect={() => setDefectOpen(true)}><Bug /> Report defect</DropdownMenuItem>}
                {canEdit && <DropdownMenuItem onSelect={() => update({ isRegression: !tc.isRegression }, tc.isRegression ? "Removed from regression" : "Marked for regression")}><Repeat /> {tc.isRegression ? "Remove from regression" : "Mark for regression"}</DropdownMenuItem>}
                {canEdit && status !== "deprecated" && <DropdownMenuItem onSelect={() => update({ status: "DEPRECATED" }, "Marked as deprecated")}><Archive /> Deprecate</DropdownMenuItem>}
                {tc.can["testcase:delete"] && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() =>
                        confirm({
                          title: `Delete ${tc.key}?`,
                          description: "The case and all its versions are removed. Past run results stay in reports.",
                          destructive: true,
                          typeToConfirm: tc.key,
                          confirmLabel: "Delete test case",
                          onConfirm: async () => {
                            if (await call(deleteTestCaseAction({ projectKey: tc.project, key: tc.key }), { success: `${tc.key} deleted` })) router.push("/test-cases")
                          },
                        })
                      }
                    >
                      <Trash2 /> Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {tc.needsReview && canEdit && (
        <div className="flex flex-col gap-3 rounded-xl border border-info/30 bg-info/[0.06] p-4 sm:flex-row sm:items-center">
          <Sparkles className="size-4 shrink-0 text-info" />
          <p className="flex-1 text-body-sm text-foreground">This case was drafted by AI and hasn’t been reviewed yet. Check the steps, then approve it.</p>
          <Button size="xs" disabled={pending} onClick={() => update({ needsReview: false, status: "READY" }, "Approved and marked ready")}>Approve</Button>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Tabs defaultValue="steps" className="min-w-0">
          <TabsList variant="line" className="mb-4">
            <TabsTrigger value="steps">Steps</TabsTrigger>
            <TabsTrigger value="history">Run history <Badge variant="neutral" className="ml-1">{executed.length}</Badge></TabsTrigger>
            <TabsTrigger value="links">Linked items</TabsTrigger>
            <TabsTrigger value="versions">Versions</TabsTrigger>
          </TabsList>

          <TabsContent value="steps" className="flex flex-col gap-4">
            <Card>
              <CardHeader><CardTitle>Preconditions</CardTitle></CardHeader>
              <CardContent className="text-body-sm text-foreground/90">
                {editing ? (
                  <Textarea aria-label="Preconditions" value={pre} onChange={(e) => setPre(e.target.value)} placeholder="User is signed in as…" />
                ) : (
                  <p className="whitespace-pre-wrap">{tc.preconditions || <span className="text-muted-foreground">None</span>}</p>
                )}
                {!editing && tc.testData && (
                  <div className="mt-3"><div className="mb-1 text-micro text-subtle-foreground uppercase">Test data</div><pre className="overflow-x-auto rounded-md bg-muted p-2 font-mono text-caption">{tc.testData}</pre></div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Test steps</CardTitle>
                <CardDescription>{steps.length} step{steps.length === 1 ? "" : "s"}{tc.avgDurationSec ? ` · avg. ${formatDuration(tc.avgDurationSec)}` : ""}</CardDescription>
                {editing && (
                  <CardAction className="flex gap-1">
                    <Button size="xs" variant="ghost" onClick={() => setEditing(false)}><X /> Cancel</Button>
                    <Button size="xs" onClick={saveSteps} loading={saving}><Check /> Save</Button>
                  </CardAction>
                )}
              </CardHeader>
              <CardContent>
                <AnimatePresence mode="wait" initial={false}>
                  {editing ? (
                    <motion.div key="edit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col gap-2">
                      {draft.map((s, i) => (
                        <div key={i} className="grid grid-cols-[16px_20px_1fr_1fr_28px] items-start gap-2">
                          <GripVertical className="mt-2 size-4 text-subtle-foreground" />
                          <span className="mt-2 font-mono text-caption text-muted-foreground">{i + 1}</span>
                          <Textarea aria-label={`Step ${i + 1} action`} className="min-h-9" value={s.action} onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? { ...x, action: e.target.value } : x)))} />
                          <Textarea aria-label={`Step ${i + 1} expected`} className="min-h-9" value={s.expected} onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? { ...x, expected: e.target.value } : x)))} />
                          <Button size="icon-sm" variant="ghost" aria-label="Remove step" disabled={draft.length === 1} onClick={() => setDraft((d) => d.filter((_, j) => j !== i))}><Trash2 /></Button>
                        </div>
                      ))}
                      <Button size="sm" variant="ghost" className="self-start" onClick={() => setDraft((d) => [...d, { action: "", expected: "", testData: "" }])}><Plus /> Add step</Button>
                      <Textarea aria-label="Change note" className="min-h-9" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What changed? (optional, shown in Versions)" />
                    </motion.div>
                  ) : steps.length === 0 ? (
                    <p className="text-body-sm text-muted-foreground">No steps yet.</p>
                  ) : (
                    <motion.ol key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border">
                      <li className="grid grid-cols-[32px_1fr_1fr] gap-4 bg-elevated/40 px-4 py-2 text-caption text-muted-foreground">
                        <span>#</span><span>Action</span><span>Expected result</span>
                      </li>
                      {steps.map((s, i) => (
                        <li key={i} className="grid grid-cols-[32px_1fr_1fr] gap-4 px-4 py-3 text-body-sm">
                          <span className="grid size-6 place-items-center rounded-full bg-muted font-mono text-caption text-muted-foreground">{i + 1}</span>
                          <div className="flex flex-col gap-1">
                            <span className="text-foreground">{s.action}</span>
                            {s.testData && <code className="w-fit rounded-xs bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">{s.testData}</code>}
                          </div>
                          <span className="text-muted-foreground">{s.expected}</span>
                        </li>
                      ))}
                    </motion.ol>
                  )}
                </AnimatePresence>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history">
            <Card>
              <CardHeader>
                <CardTitle>Recent runs</CardTitle>
                <CardDescription>{passRate === null ? "Not run yet" : `${passRate}% pass rate over the last ${executed.length} runs`}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {executed.length > 0 && (
                  <div className="flex h-10 items-end gap-1" aria-label="Run outcome history">
                    {[...executed].reverse().map((h) => (
                      <div
                        key={h.executionId}
                        title={`${h.run.name}: ${h.status.toLowerCase()}`}
                        className="flex-1 rounded-sm"
                        style={{ height: h.status === "PASSED" ? "100%" : "60%", background: h.status === "PASSED" ? "var(--success)" : h.status === "FAILED" ? "var(--danger)" : "var(--warning)" }}
                      />
                    ))}
                  </div>
                )}
                {executed.length === 0 ? (
                  <p className="text-body-sm text-muted-foreground">This case hasn’t been run yet. Add it to a test plan to run it.</p>
                ) : (
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {executed.map((h) => {
                      const by = person(h.executedBy)
                      return (
                        <Link key={h.executionId} href={`/test-execution?run=${h.run.id}`} className="flex items-center gap-3 px-4 py-2.5 text-body-sm transition-colors hover:bg-accent">
                          <span className="w-40 truncate text-muted-foreground">{h.run.name}</span>
                          <RunStatusBadge status={low<RunStatusKey>(h.status)} />
                          {h.run.environment && <span className="text-muted-foreground">{h.run.environment}</span>}
                          <span className="ml-auto flex items-center gap-3">
                            {h.durationSec != null && <span className="text-caption text-muted-foreground tabular-nums">{formatDuration(h.durationSec)}</span>}
                            {by && <UserAvatar user={by} size="xs" />}
                            <span className="w-16 text-right text-caption text-subtle-foreground">{h.executedAt ? timeAgo(h.executedAt) : ""}</span>
                          </span>
                        </Link>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="links" className="flex flex-col gap-4">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="size-4 text-info" /> Requirements</CardTitle></CardHeader>
              <CardContent className="flex flex-col gap-2">
                {tc.requirements.length === 0 && <p className="text-body-sm text-muted-foreground">Not linked to a requirement. Link cases from the requirement side.</p>}
                {tc.requirements.map((r) => (
                  <Link key={r.key} href={`/requirements?open=${r.key}`} className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-border-strong">
                    <EntityKey>{r.key}</EntityKey>
                    <span className="flex-1 truncate text-body-sm text-foreground">{r.title}</span>
                    <Badge variant="neutral" className="capitalize">{r.status.toLowerCase().replace("_", " ")}</Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Bug className="size-4 text-danger" /> Defects found by this case</CardTitle>
                {tc.can["defect:create"] && <CardAction><Button size="xs" variant="ghost" onClick={() => setDefectOpen(true)}><Plus /> Report defect</Button></CardAction>}
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {tc.defects.length === 0 && <p className="text-body-sm text-muted-foreground">No defects linked.</p>}
                {tc.defects.map((d) => (
                  <Link key={d.key} href={`/defects/${d.key}`} className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-border-strong">
                    <EntityKey>{d.key}</EntityKey>
                    <span className="flex-1 truncate text-body-sm text-foreground">{d.title}</span>
                    <SeverityBadge severity={low<SeverityKey>(d.severity)} />
                    <DefectStatusBadge status={low<DefectStatusKey>(d.status)} />
                  </Link>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="versions">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><History className="size-4" /> Version history</CardTitle><CardDescription>Every save of the steps creates a new version.</CardDescription></CardHeader>
              <CardContent className="flex flex-col gap-1">
                {tc.versions.map((v) => {
                  const by = person(v.createdBy)
                  return (
                    <div key={v.version} className="flex items-center gap-3 rounded-md px-3 py-2 text-body-sm hover:bg-accent">
                      <span className="font-mono text-caption">v{v.version}</span>
                      <span className="flex-1 truncate text-muted-foreground">{v.changeNote || (v.version === 1 ? "Created" : "Edited")}{v.version === tc.version && " · current"}</span>
                      {by && <UserAvatar user={by} size="xs" />}
                      <span className="text-caption text-subtle-foreground">{formatDate(v.createdAt)}</span>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <aside className="flex flex-col gap-4">
          <Card size="sm">
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="flex flex-col divide-y divide-border">
              <Prop label="Status">
                <Select value={status} disabled={!canEdit || pending} onValueChange={(v) => update({ status: v.toUpperCase() }, `Status set to ${v}`)}>
                  <SelectTrigger size="sm" className="h-7 w-full capitalize"><SelectValue /></SelectTrigger>
                  <SelectContent>{["draft", "ready", "deprecated"].map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                </Select>
              </Prop>
              <Prop label="Priority">
                <Select value={tc.priority.toLowerCase()} disabled={!canEdit || pending} onValueChange={(v) => update({ priority: v.toUpperCase() }, "Priority updated")}>
                  <SelectTrigger size="sm" className="h-7 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{(["critical", "high", "medium", "low"] as const).map((p) => <SelectItem key={p} value={p}><PriorityLabel priority={p as PriorityKey} /></SelectItem>)}</SelectContent>
                </Select>
              </Prop>
              <Prop label="Owner">
                <Select value={owner?.id ?? "none"} disabled={!canEdit || pending} onValueChange={(v) => update({ ownerId: v === "none" ? null : v }, v === "none" ? "Owner cleared" : `Assigned to ${people.find((p) => p.id === v)?.name ?? "member"}`)}>
                  <SelectTrigger size="sm" className="h-7 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {people.filter((u) => u.status === "active" || u.id === owner?.id).map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Prop>
              <Prop label="Type"><span className="capitalize">{tc.type.toLowerCase()}</span></Prop>
              <Prop label="Automation"><AutomationLabel value={low(tc.automation)} /></Prop>
              <Prop label="Last run"><RunStatusBadge status={lastRun} /></Prop>
              <Prop label="Avg. duration">{tc.avgDurationSec ? formatDuration(tc.avgDurationSec) : "No runs yet"}</Prop>
              {tc.estimatedMinutes != null && <Prop label="Estimate">{tc.estimatedMinutes} min</Prop>}
              <Prop label="Tags">
                <div className="flex flex-wrap gap-1">{tc.tags.length ? tc.tags.map((t) => <Badge key={t} variant="neutral">{t}</Badge>) : <span className="text-muted-foreground">None</span>}</div>
              </Prop>
            </CardContent>
          </Card>
          {canEdit && (
            <Card size="sm" className="relative overflow-hidden">
              <div className="pointer-events-none absolute inset-0 bg-brand-glow" />
              <CardHeader className="relative"><CardTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /> AI variants</CardTitle></CardHeader>
              <CardContent className="relative flex flex-col gap-2 text-body-sm">
                <p className="text-foreground/90">Ask AI for negative and boundary variants of this case. Drafts wait for your review in AI history.</p>
                <Button size="xs" variant="soft" className="self-start" onClick={generateVariants}>Generate variants</Button>
              </CardContent>
            </Card>
          )}
        </aside>
      </div>

      <CreateDefectDialog open={defectOpen} onOpenChange={setDefectOpen} defaultProject={tc.project} prefill={{ linkedCase: tc.key, requirementKey: tc.requirements[0]?.key }} />
      {confirmDialog}
    </div>
  )
}
