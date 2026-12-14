"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "motion/react"
import { toast } from "sonner"
import { ArrowLeft, Sparkles, Paperclip, MessageSquare, Send, Trash2, MoreHorizontal, Copy, FileText, ImageIcon, History, CheckCircle2, PlayCircle } from "lucide-react"

import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { UserAvatar } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { EntityKey, SeverityBadge, DefectStatusBadge, PriorityLabel, defectStatusMeta, StatusDot, type DefectStatusKey, type SeverityKey, type PriorityKey } from "@/components/patterns/status"
import { useWorkspace, toPerson } from "@/components/shell/workspace"
import { call } from "@/lib/action-client"
import { addDefectCommentAction, deleteDefectAction, deleteDefectCommentAction, updateDefectAction } from "@/modules/defects/actions"
import type { getDefect } from "@/modules/defects/queries"

type Ref = { id: string; name: string; initials: string; avatarUrl?: string | null } | null
type Raw = Awaited<ReturnType<typeof getDefect>>
/** getDefect's DTO after JSON (dates as strings), plus the project key. */
export type DefectDetail = Omit<Raw, "createdAt" | "updatedAt" | "resolvedAt" | "closedAt" | "comments" | "attachments" | "history"> & {
  project: string
  createdAt: string
  updatedAt: string
  resolvedAt: string | null
  closedAt: string | null
  comments: (Omit<Raw["comments"][number], "createdAt" | "updatedAt"> & { createdAt: string; updatedAt: string })[]
  attachments: (Omit<Raw["attachments"][number], "createdAt"> & { createdAt: string })[]
  history: (Omit<Raw["history"][number], "at"> & { at: string })[]
}

/** The usual next steps from each status. Leads can also pick any status from the menu. */
const transitions: Record<DefectStatusKey, { to: DefectStatusKey; label: string; primary?: boolean }[]> = {
  new: [{ to: "triaged", label: "Triage", primary: true }, { to: "duplicate", label: "Mark duplicate" }],
  triaged: [{ to: "in_progress", label: "Start progress", primary: true }, { to: "wont_fix", label: "Won’t fix" }],
  in_progress: [{ to: "in_review", label: "Send to review", primary: true }, { to: "resolved", label: "Mark resolved" }],
  in_review: [{ to: "resolved", label: "Mark resolved", primary: true }, { to: "in_progress", label: "Request changes" }],
  resolved: [{ to: "ready_for_retest", label: "Ready for retest", primary: true }, { to: "reopened", label: "Reopen" }],
  ready_for_retest: [{ to: "verified", label: "Verify fix", primary: true }, { to: "reopened", label: "Reopen" }],
  verified: [{ to: "closed", label: "Close", primary: true }, { to: "reopened", label: "Reopen" }],
  closed: [{ to: "reopened", label: "Reopen", primary: true }],
  reopened: [{ to: "in_progress", label: "Start progress", primary: true }],
  wont_fix: [{ to: "reopened", label: "Reopen", primary: true }],
  duplicate: [{ to: "reopened", label: "Reopen", primary: true }],
}

const lowerKey = <T extends string>(v: string) => v.toLowerCase() as T
const fmtSize = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)
const person = (r: Ref) => (r ? toPerson(r) : null)

export function DefectDetailView({ d }: { d: DefectDetail }) {
  const router = useRouter()
  const { people, me } = useWorkspace()
  const status = lowerKey<DefectStatusKey>(d.status)
  const [comment, setComment] = React.useState("")
  const [posting, setPosting] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const canTriage = !!d.can["defect:triage"]
  const canEdit = !!d.can.edit || canTriage
  const reporter = person(d.reporter)
  const [now] = React.useState(() => Date.now())
  const ageDays = Math.max(0, Math.floor((now - Date.parse(d.createdAt)) / 86_400_000))

  const update = async (input: Record<string, unknown>, success: string) => {
    setPending(true)
    const res = await call(updateDefectAction({ projectKey: d.project, key: d.key, ...input }), { success })
    setPending(false)
    if (res) router.refresh()
  }

  const transition = (to: DefectStatusKey) => {
    const go = () => update({ status: to.toUpperCase() }, `${d.key} moved to ${defectStatusMeta[to].label}`)
    if (to === "closed" || to === "wont_fix") {
      confirm({ title: `${to === "closed" ? "Close" : "Close as won’t fix"} ${d.key}?`, description: "It drops out of open counts and release readiness. You can reopen it later.", confirmLabel: defectStatusMeta[to].label, onConfirm: go })
    } else go()
  }

  const post = async () => {
    if (!comment.trim()) return
    setPosting(true)
    const mentions = people.filter((p) => comment.includes(`@${p.name.split(" ")[0]}`)).map((p) => p.id)
    const res = await call(addDefectCommentAction({ projectKey: d.project, key: d.key, body: comment.trim(), mentions }), { success: "Comment posted" })
    setPosting(false)
    if (!res) return
    setComment("")
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Link href="/defects" className="inline-flex w-fit items-center gap-1.5 text-body-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Defects
        </Link>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <EntityKey className="text-body-sm">{d.key}</EntityKey>
              <SeverityBadge severity={lowerKey<SeverityKey>(d.severity)} />
              <AnimatePresence mode="popLayout">
                <motion.span key={status} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}>
                  <DefectStatusBadge status={status} />
                </motion.span>
              </AnimatePresence>
              {d.aiDrafted && <Badge variant="default"><Sparkles /> AI drafted</Badge>}
              {d.labels.map((l) => <Badge key={l} variant="neutral">{l}</Badge>)}
            </div>
            <h1 className="text-heading-1">{d.title}</h1>
            <p className="text-body text-muted-foreground">
              {[`Reported${reporter ? ` by ${reporter.name}` : ""} ${timeAgo(d.createdAt)}`, d.environment, d.module].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {canEdit &&
              transitions[status].map((t) => (
                <Button key={t.to} size="sm" variant={t.primary ? "default" : "outline"} disabled={pending} onClick={() => transition(t.to)}>
                  {t.primary && <CheckCircle2 />} {t.label}
                </Button>
              ))}
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="icon-sm" variant="outline" aria-label="More actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => { navigator.clipboard?.writeText(d.key); toast.success("Key copied") }}><Copy /> Copy key</DropdownMenuItem>
                {canTriage && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel>Set status</DropdownMenuLabel>
                    {(Object.keys(defectStatusMeta) as DefectStatusKey[]).filter((s) => s !== status).map((s) => (
                      <DropdownMenuItem key={s} onSelect={() => transition(s)}><StatusDot tone={defectStatusMeta[s].tone} /> {defectStatusMeta[s].label}</DropdownMenuItem>
                    ))}
                  </>
                )}
                {d.can["defect:delete"] && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() =>
                        confirm({
                          title: `Delete ${d.key}?`,
                          description: "This removes the defect and its comments. Linked runs lose the reference.",
                          destructive: true,
                          typeToConfirm: d.key,
                          confirmLabel: "Delete defect",
                          onConfirm: async () => {
                            if (await call(deleteDefectAction({ projectKey: d.project, key: d.key }), { success: `${d.key} deleted` })) router.push("/defects")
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

      {d.duplicateOf && (
        <div className="flex flex-col gap-3 rounded-xl border border-warning/30 bg-warning/[0.06] p-4 sm:flex-row sm:items-center">
          <Copy className="size-4 shrink-0 text-warning" />
          <p className="flex-1 text-body-sm text-foreground">
            Marked as a duplicate of <Link href={`/defects/${d.duplicateOf.key}`} className="font-mono underline underline-offset-4">{d.duplicateOf.key}</Link> “{d.duplicateOf.title}”.
          </p>
          {canTriage && <Button size="xs" variant="outline" disabled={pending} onClick={() => update({ duplicateOfKey: null }, "Duplicate link removed")}>Not a duplicate</Button>}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader><CardTitle>Description</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-4 text-body-sm">
              {d.description ? <p className="whitespace-pre-wrap text-foreground/90">{d.description}</p> : <p className="text-muted-foreground">No description.</p>}
              {d.stepsToReproduce.length > 0 && (
                <div>
                  <div className="mb-2 text-micro text-subtle-foreground uppercase">Steps to reproduce</div>
                  <ol className="list-decimal space-y-1 pl-5 text-foreground/90">{d.stepsToReproduce.map((s, i) => <li key={i}>{s}</li>)}</ol>
                </div>
              )}
              {(d.expectedResult || d.actualResult) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-success/25 bg-success/[0.05] p-3">
                    <div className="mb-1 text-micro text-success-foreground uppercase">Expected</div>
                    <p className="whitespace-pre-wrap text-foreground/90">{d.expectedResult || "Not given"}</p>
                  </div>
                  <div className="rounded-lg border border-danger/25 bg-danger/[0.05] p-3">
                    <div className="mb-1 text-micro text-danger-foreground uppercase">Actual</div>
                    <p className="whitespace-pre-wrap text-foreground/90">{d.actualResult || "Not given"}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Tabs defaultValue="comments">
            <TabsList variant="line">
              <TabsTrigger value="comments"><MessageSquare /> Comments <Badge variant="neutral" className="ml-1">{d.comments.length}</Badge></TabsTrigger>
              <TabsTrigger value="attachments"><Paperclip /> Attachments <Badge variant="neutral" className="ml-1">{d.attachments.length}</Badge></TabsTrigger>
              <TabsTrigger value="history"><History /> History</TabsTrigger>
            </TabsList>
            <TabsContent value="comments" className="mt-4 flex flex-col gap-4">
              {d.comments.length === 0 && <p className="text-body-sm text-muted-foreground">No comments yet.</p>}
              {d.comments.map((c) => {
                const by = person(c.author)
                return (
                  <motion.div key={c.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="group flex gap-3">
                    {by ? <UserAvatar user={by} size="md" /> : <span className="size-8" />}
                    <div className="flex flex-1 flex-col gap-1 rounded-lg border border-border bg-card p-3">
                      <div className="flex items-center gap-2 text-body-sm">
                        <span className="font-medium text-foreground">{by?.name ?? "Former member"}</span>
                        <span className="text-caption text-subtle-foreground">{timeAgo(c.createdAt)}</span>
                        {c.mine && (
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            className="ml-auto opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                            aria-label="Delete comment"
                            onClick={() =>
                              confirm({
                                title: "Delete this comment?",
                                destructive: true,
                                confirmLabel: "Delete",
                                onConfirm: async () => {
                                  if (await call(deleteDefectCommentAction({ projectKey: d.project, key: d.key, commentId: c.id }), { success: "Comment deleted" })) router.refresh()
                                },
                              })
                            }
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap text-body-sm text-foreground/90">{c.body}</p>
                    </div>
                  </motion.div>
                )
              })}
              {d.can["comment:create"] && (
                <div className="flex gap-3">
                  <UserAvatar user={me} size="md" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Textarea
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) post() }}
                      placeholder="Add a comment… Use @FirstName to mention someone"
                      aria-label="New comment"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-caption text-subtle-foreground">Ctrl + Enter to send</span>
                      <Button size="sm" onClick={post} loading={posting} disabled={!comment.trim()}><Send /> Comment</Button>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>
            <TabsContent value="attachments" className="mt-4 flex flex-col gap-3">
              {d.attachments.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-3">
                  {d.attachments.map((a) => {
                    const Icon = a.mimeType.startsWith("image/") ? ImageIcon : FileText
                    return (
                      <div key={a.id} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
                        <span className="grid size-9 place-items-center rounded-md bg-elevated"><Icon className="size-4 text-muted-foreground" /></span>
                        <span className="min-w-0"><span className="block truncate text-body-sm text-foreground">{a.fileName}</span><span className="text-caption text-muted-foreground">{fmtSize(a.sizeBytes)} · {timeAgo(a.createdAt)}</span></span>
                      </div>
                    )
                  })}
                </div>
              )}
              <p className="text-caption text-muted-foreground">{d.attachments.length === 0 ? "No attachments. " : ""}Uploading files arrives once file storage is connected.</p>
            </TabsContent>
            <TabsContent value="history" className="mt-4">
              {d.history.length === 0 ? (
                <p className="text-body-sm text-muted-foreground">No changes recorded yet.</p>
              ) : (
                <ol className="relative flex flex-col gap-3 border-l border-border pl-4">
                  {d.history.map((h) => (
                    <li key={h.id} className="relative text-body-sm">
                      <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-border-strong ring-4 ring-background" />
                      <span className="text-foreground">{h.actor ? `${h.actor.name} ` : ""}{h.summary}</span> <span className="text-caption text-subtle-foreground">{timeAgo(h.at)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </TabsContent>
          </Tabs>
        </div>

        <aside className="flex flex-col gap-4">
          <Card size="sm">
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="flex flex-col divide-y divide-border text-body-sm">
              <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2">
                <span className="text-muted-foreground">Assignee</span>
                <Select value={d.assignee?.id ?? "none"} disabled={!canEdit || pending} onValueChange={(v) => update({ assigneeId: v === "none" ? null : v }, v === "none" ? "Unassigned" : `Assigned to ${people.find((p) => p.id === v)?.name ?? "member"}`)}>
                  <SelectTrigger size="sm" className="h-7 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {people.filter((u) => u.status === "active" || u.id === d.assignee?.id).map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2">
                <span className="text-muted-foreground">Severity</span>
                <Select value={d.severity.toLowerCase()} disabled={!canEdit || pending} onValueChange={(v) => update({ severity: v.toUpperCase() }, "Severity updated")}>
                  <SelectTrigger size="sm" className="h-7 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{(["blocker", "critical", "major", "minor", "trivial"] as const).map((s) => <SelectItem key={s} value={s}><SeverityBadge severity={s} /></SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2">
                <span className="text-muted-foreground">Priority</span>
                <Select value={d.priority.toLowerCase()} disabled={!canEdit || pending} onValueChange={(v) => update({ priority: v.toUpperCase() }, "Priority updated")}>
                  <SelectTrigger size="sm" className="h-7 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{(["critical", "high", "medium", "low"] as const).map((s) => <SelectItem key={s} value={s}><PriorityLabel priority={s as PriorityKey} /></SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2"><span className="text-muted-foreground">Reporter</span>{reporter ? <UserAvatar user={reporter} showName size="xs" /> : "Unknown"}</div>
              {d.environment && <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2"><span className="text-muted-foreground">Environment</span>{d.environment}</div>}
              {d.foundInBuild && <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2"><span className="text-muted-foreground">Found in</span><span className="font-mono text-caption">{d.foundInBuild}</span></div>}
              {d.fixedInBuild && <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2"><span className="text-muted-foreground">Fixed in</span><span className="font-mono text-caption">{d.fixedInBuild}</span></div>}
              <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2"><span className="text-muted-foreground">Age</span>{ageDays} day{ageDays === 1 ? "" : "s"}</div>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader><CardTitle>Linked items</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-2">
              {d.testCase && (
                <Link href={`/test-cases/${d.testCase.key}`} className="flex items-center gap-2 rounded-md border border-border p-2 text-body-sm transition-colors hover:border-border-strong">
                  <EntityKey>{d.testCase.key}</EntityKey><span className="truncate text-muted-foreground">{d.testCase.title}</span>
                </Link>
              )}
              {d.requirement && (
                <Link href={`/requirements?open=${d.requirement.key}`} className="flex items-center gap-2 rounded-md border border-border p-2 text-body-sm transition-colors hover:border-border-strong">
                  <EntityKey>{d.requirement.key}</EntityKey><span className="truncate text-muted-foreground">{d.requirement.title}</span>
                </Link>
              )}
              {d.execution && (
                <Link href={`/test-execution?run=${d.execution.run.id}`} className="flex items-center gap-2 rounded-md border border-border p-2 text-body-sm transition-colors hover:border-border-strong">
                  <PlayCircle className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate text-muted-foreground">{d.execution.run.name}</span>
                </Link>
              )}
              {d.duplicates.map((x) => (
                <Link key={x.key} href={`/defects/${x.key}`} className="flex items-center gap-2 rounded-md border border-border p-2 text-body-sm transition-colors hover:border-border-strong">
                  <EntityKey>{x.key}</EntityKey><span className="truncate text-muted-foreground">Duplicate: {x.title}</span>
                </Link>
              ))}
              {!d.testCase && !d.requirement && !d.execution && d.duplicates.length === 0 && <p className="text-body-sm text-muted-foreground">Nothing linked. Defects logged from a failed test link to it automatically.</p>}
            </CardContent>
          </Card>
        </aside>
      </div>
      {confirmDialog}
    </div>
  )
}
