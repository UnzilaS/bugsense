"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "motion/react"
import { toast } from "sonner"
import {
  ArrowLeft,
  Sparkles,
  Paperclip,
  MessageSquare,
  Send,
  ExternalLink,
  Trash2,
  MoreHorizontal,
  Copy,
  Link2,
  ImageIcon,
  FileText,
  History,
  CheckCircle2,
} from "lucide-react"

import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { UserAvatar } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { EntityKey, SeverityBadge, DefectStatusBadge, PriorityLabel, defectStatusMeta, type DefectStatusKey } from "@/components/patterns/status"
import { defectByKey, userById, users, currentUser } from "@/mocks/data"

const transitions: Record<DefectStatusKey, { to: DefectStatusKey; label: string; primary?: boolean }[]> = {
  new: [{ to: "triaged", label: "Triage", primary: true }, { to: "closed", label: "Close as invalid" }],
  triaged: [{ to: "in_progress", label: "Start progress", primary: true }],
  in_progress: [{ to: "in_review", label: "Send to review", primary: true }],
  in_review: [{ to: "resolved", label: "Mark resolved", primary: true }, { to: "in_progress", label: "Request changes" }],
  resolved: [{ to: "closed", label: "Verify & close", primary: true }, { to: "reopened", label: "Reopen" }],
  closed: [{ to: "reopened", label: "Reopen", primary: true }],
  reopened: [{ to: "in_progress", label: "Start progress", primary: true }],
}

type Comment = { id: string; by: string; at: string; body: string }

export function DefectDetailView({ defectKey }: { defectKey: string }) {
  const router = useRouter()
  const d = defectByKey(defectKey)!
  const [status, setStatus] = React.useState<DefectStatusKey>(d.status)
  const [assignee, setAssignee] = React.useState(d.assignee)
  const [severity, setSeverity] = React.useState<string>(d.severity)
  const [comment, setComment] = React.useState("")
  const [comments, setComments] = React.useState<Comment[]>([
    { id: "c1", by: d.reporter, at: d.createdAt, body: "Reproduced on Staging with the linked test case. Request ID attached in the log." },
    { id: "c2", by: d.assignee, at: d.updatedAt, body: "Looking into it. Likely related to the fee calculation refactor in #2291." },
  ])
  const [history, setHistory] = React.useState([
    { at: d.updatedAt, text: `${userById(d.assignee).name} changed status to ${defectStatusMeta[d.status].label}` },
    { at: d.createdAt, text: `${userById(d.reporter).name} reported this defect` },
  ])
  const [confirm, confirmDialog] = useConfirm()

  const transition = (to: DefectStatusKey) => {
    const doIt = () => {
      setStatus(to)
      setHistory((h) => [{ at: new Date("2026-12-14T09:00:00Z").toISOString(), text: `${currentUser.name} changed status to ${defectStatusMeta[to].label}` }, ...h])
      toast.success(`${d.key} moved to ${defectStatusMeta[to].label}`)
    }
    if (to === "closed") {
      confirm({ title: `Close ${d.key}?`, description: "Closed defects drop out of open counts and release readiness.", confirmLabel: "Close defect", onConfirm: doIt })
    } else doIt()
  }

  const post = () => {
    if (!comment.trim()) return
    setComments((c) => [...c, { id: `c${c.length + 1}`, by: currentUser.id, at: new Date("2026-12-14T09:00:00Z").toISOString(), body: comment.trim() }])
    setComment("")
    toast.success("Comment posted")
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
              <SeverityBadge severity={severity as typeof d.severity} />
              <AnimatePresence mode="popLayout">
                <motion.span key={status} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4 }}>
                  <DefectStatusBadge status={status} />
                </motion.span>
              </AnimatePresence>
              {d.labels.map((l) => <Badge key={l} variant="neutral">{l}</Badge>)}
            </div>
            <h1 className="text-heading-1">{d.title}</h1>
            <p className="text-body text-muted-foreground">
              Reported by {userById(d.reporter).name} {timeAgo(d.createdAt)} · {d.environment} · {d.module}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {transitions[status].map((t) => (
              <Button key={t.to} size="sm" variant={t.primary ? "default" : "outline"} onClick={() => transition(t.to)}>
                {t.primary && <CheckCircle2 />} {t.label}
              </Button>
            ))}
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="icon-sm" variant="outline" aria-label="More actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => { navigator.clipboard?.writeText(d.key); toast.success("Key copied") }}><Copy /> Copy key</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => toast.success("Created JIRA issue PAY-4821", { description: "Linked and syncing both ways." })}><ExternalLink /> Push to Jira</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => confirm({ title: `Delete ${d.key}?`, description: "This removes the defect and its comments. Linked runs lose the reference.", destructive: true, typeToConfirm: d.key, confirmLabel: "Delete defect", onConfirm: () => { toast.success(`${d.key} deleted`); router.push("/defects") } })}
                >
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {d.aiDuplicateOf && (
        <div className="flex flex-col gap-3 rounded-xl border border-warning/30 bg-warning/[0.06] p-4 sm:flex-row sm:items-center">
          <Sparkles className="size-4 shrink-0 text-warning" />
          <p className="flex-1 text-body-sm text-foreground">
            AI found a likely duplicate: <Link href={`/defects`} className="font-mono underline underline-offset-4">{d.aiDuplicateOf}</Link> has the same failing step and stack trace (92% similar).
          </p>
          <div className="flex gap-2">
            <Button size="xs" variant="outline" onClick={() => toast("Marked as not a duplicate")}>Not a duplicate</Button>
            <Button size="xs" onClick={() => { setStatus("closed"); toast.success(`Merged into ${d.aiDuplicateOf}`) }}>Merge</Button>
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader><CardTitle>Description</CardTitle></CardHeader>
            <CardContent className="flex flex-col gap-4 text-body-sm">
              <p className="text-foreground/90">{d.description}</p>
              <div>
                <div className="mb-2 text-micro text-subtle-foreground uppercase">Steps to reproduce</div>
                <ol className="list-decimal space-y-1 pl-5 text-foreground/90">{d.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-success/25 bg-success/[0.05] p-3">
                  <div className="mb-1 text-micro text-success-foreground uppercase">Expected</div>
                  <p className="text-foreground/90">{d.expected}</p>
                </div>
                <div className="rounded-lg border border-danger/25 bg-danger/[0.05] p-3">
                  <div className="mb-1 text-micro text-danger-foreground uppercase">Actual</div>
                  <p className="text-foreground/90">{d.actual}</p>
                </div>
              </div>
              <pre className="overflow-x-auto rounded-lg border border-border bg-background/60 p-3 font-mono text-caption leading-relaxed text-muted-foreground">
{`POST /v1/refunds  200 OK  (412ms)
request_id: req_9f2a71c   env: ${d.environment.toLowerCase()}
{ "amount": 4999, "fee_amount": 145, "expected_fee": 73 }`}
              </pre>
            </CardContent>
          </Card>

          <Tabs defaultValue="comments">
            <TabsList variant="line">
              <TabsTrigger value="comments"><MessageSquare /> Comments <Badge variant="neutral" className="ml-1">{comments.length}</Badge></TabsTrigger>
              <TabsTrigger value="attachments"><Paperclip /> Attachments</TabsTrigger>
              <TabsTrigger value="history"><History /> History</TabsTrigger>
            </TabsList>
            <TabsContent value="comments" className="mt-4 flex flex-col gap-4">
              {comments.map((c) => (
                <motion.div key={c.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
                  <UserAvatar user={userById(c.by)} size="md" />
                  <div className="flex flex-1 flex-col gap-1 rounded-lg border border-border bg-card p-3">
                    <div className="flex items-center gap-2 text-body-sm">
                      <span className="font-medium text-foreground">{userById(c.by).name}</span>
                      <span className="text-caption text-subtle-foreground">{timeAgo(c.at)}</span>
                    </div>
                    <p className="text-body-sm text-foreground/90">{c.body}</p>
                  </div>
                </motion.div>
              ))}
              <div className="flex gap-3">
                <UserAvatar user={currentUser} size="md" />
                <div className="flex flex-1 flex-col gap-2">
                  <Textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) post() }}
                    placeholder="Add a comment… Use @ to mention"
                    aria-label="New comment"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-caption text-subtle-foreground">Ctrl + Enter to send</span>
                    <Button size="sm" onClick={post} disabled={!comment.trim()}><Send /> Comment</Button>
                  </div>
                </div>
              </div>
            </TabsContent>
            <TabsContent value="attachments" className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                { name: "refund-ledger.png", icon: ImageIcon, size: "248 KB" },
                { name: "har-export.har", icon: FileText, size: "1.2 MB" },
                { name: "console.log", icon: FileText, size: "18 KB" },
              ].map((a) => (
                <button key={a.name} onClick={() => toast(`Opening ${a.name}`)} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3 text-left outline-none transition-colors hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring/50">
                  <span className="grid size-9 place-items-center rounded-md bg-elevated"><a.icon className="size-4 text-muted-foreground" /></span>
                  <span className="min-w-0"><span className="block truncate text-body-sm text-foreground">{a.name}</span><span className="text-caption text-muted-foreground">{a.size}</span></span>
                </button>
              ))}
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong p-3 text-body-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground">
                <Paperclip className="size-4" /> Attach file
                <input type="file" className="sr-only" onChange={(e) => e.target.files?.[0] && toast.success(`${e.target.files[0].name} attached`)} />
              </label>
            </TabsContent>
            <TabsContent value="history" className="mt-4">
              <ol className="relative flex flex-col gap-3 border-l border-border pl-4">
                {history.map((h, i) => (
                  <li key={i} className="relative text-body-sm">
                    <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-border-strong ring-4 ring-background" />
                    <span className="text-foreground">{h.text}</span> <span className="text-caption text-subtle-foreground">{timeAgo(h.at)}</span>
                  </li>
                ))}
              </ol>
            </TabsContent>
          </Tabs>
        </div>

        <aside className="flex flex-col gap-4">
          <Card size="sm">
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="flex flex-col divide-y divide-border text-body-sm">
              <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2">
                <span className="text-muted-foreground">Assignee</span>
                <Select value={assignee} onValueChange={(v) => { setAssignee(v); toast.success(`Assigned to ${userById(v).name}`) }}>
                  <SelectTrigger size="sm" className="h-7 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{users.filter((u) => u.status === "active").map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2">
                <span className="text-muted-foreground">Severity</span>
                <Select value={severity} onValueChange={(v) => { setSeverity(v); toast.success("Severity updated") }}>
                  <SelectTrigger size="sm" className="h-7 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{(["critical", "major", "minor", "trivial"] as const).map((s) => <SelectItem key={s} value={s}><SeverityBadge severity={s} /></SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2"><span className="text-muted-foreground">Priority</span><PriorityLabel priority={d.priority} /></div>
              <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2"><span className="text-muted-foreground">Reporter</span><UserAvatar user={userById(d.reporter)} showName size="xs" /></div>
              <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2"><span className="text-muted-foreground">Environment</span>{d.environment}</div>
              <div className="grid grid-cols-[100px_1fr] items-center gap-2 py-2"><span className="text-muted-foreground">Age</span>{d.ageDays} days</div>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader>
              <CardTitle>Linked items</CardTitle>
              <CardAction><Button size="icon-xs" variant="ghost" aria-label="Link item" onClick={() => toast("Item picker ships with the linking API")}><Link2 /></Button></CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {d.linkedCase && (
                <Link href={`/test-cases/${d.linkedCase}`} className="flex items-center gap-2 rounded-md border border-border p-2 text-body-sm transition-colors hover:border-border-strong">
                  <EntityKey>{d.linkedCase}</EntityKey><span className="truncate text-muted-foreground">Failing test case</span>
                </Link>
              )}
              <button onClick={() => toast("Opening GitHub PR #2291")} className="flex items-center gap-2 rounded-md border border-border p-2 text-left text-body-sm transition-colors hover:border-border-strong">
                <span className="font-mono text-caption text-muted-foreground">#2291</span><span className="truncate text-muted-foreground">Ledger fee refactor</span><ExternalLink className="ml-auto size-3 text-subtle-foreground" />
              </button>
            </CardContent>
          </Card>
          <Card size="sm" className="relative overflow-hidden">
            <div className="pointer-events-none absolute inset-0 bg-brand-glow" />
            <CardHeader className="relative"><CardTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /> AI root-cause hint</CardTitle><CardDescription>Based on similar resolved defects</CardDescription></CardHeader>
            <CardContent className="relative text-body-sm text-foreground/90">
              3 past defects with this signature were fixed in <span className="font-mono">ledger/fees.ts</span>. Fees are likely applied once on capture and again on refund.
            </CardContent>
          </Card>
        </aside>
      </div>
      {confirmDialog}
    </div>
  )
}
