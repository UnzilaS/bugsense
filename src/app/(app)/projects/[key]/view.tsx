"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowLeft, Play, Plus, Sparkles, Settings, CheckCircle2, Bug, Target, FlaskConical, Rocket, Star, UserPlus, Trash2 } from "lucide-react"

import { timeAgo, formatDate } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { StatCard, UserAvatar, SegmentedBar, Field } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { EntityKey, SeverityBadge, DefectStatusBadge, RunStatusBadge, PriorityLabel, HealthBadge } from "@/components/patterns/status"
import { AreaChart, Legend } from "@/components/charts/charts"
import { CreateTestCaseDialog } from "@/components/patterns/entity-forms"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { usePeople, useWorkspace } from "@/components/shell/workspace"
import { call } from "@/lib/action-client"
import { deleteProjectAction, removeProjectMemberAction, setProjectMemberAction, starProjectAction, updateProjectAction } from "@/modules/projects/actions"
import type { Can } from "@/shared/types"
import type { Defect, Requirement, TestCase, TestPlan } from "../../_data/types"

type ProjectRole = "QA_LEAD" | "QA_ENGINEER" | "DEVELOPER" | "PRODUCT" | "VIEWER"
const roleLabel: Record<ProjectRole, string> = { QA_LEAD: "QA Lead", QA_ENGINEER: "QA Engineer", DEVELOPER: "Developer", PRODUCT: "Product", VIEWER: "Viewer" }

export type ProjectDetail = {
  key: string
  name: string
  description: string
  color: string
  status: "active" | "archived"
  release: string
  lead: string | null
  starred: boolean
  createdAt: string
  health: "healthy" | "at_risk" | "critical"
  passRate: number | null
  coverage: number | null
  cases: number
  requirements: number
  openDefects: number
  criticalOpen: number
  members: { id: string; role: ProjectRole }[]
  can: Can
  trend: { label: string; passed: number; failed: number }[]
  requirementList: Requirement[]
  caseList: TestCase[]
  caseTotal: number
  defectList: Defect[]
  planList: TestPlan[]
}

export function ProjectDetailView({ p }: { p: ProjectDetail }) {
  const router = useRouter()
  const userById = usePeople()
  const { people } = useWorkspace()
  const reqs = p.requirementList
  const cases = p.caseList
  const defs = p.defectList
  const plans = p.planList
  const canManage = !!p.can["project:manage"]
  const [starred, setStarred] = React.useState(p.starred)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [addOpen, setAddOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const [name, setName] = React.useState(p.name)
  const [desc, setDesc] = React.useState(p.description)
  const [release, setRelease] = React.useState(p.release)
  const [saving, setSaving] = React.useState(false)
  const [newMember, setNewMember] = React.useState<{ userId: string; role: ProjectRole }>({ userId: "", role: "QA_ENGINEER" })
  const candidates = people.filter((u) => u.status === "active" && !p.members.some((m) => m.id === u.id))

  const pass = p.passRate ?? 0
  const cov = p.coverage ?? 0
  const readiness = [
    { label: "Pass rate at least 90%", done: p.passRate !== null && pass >= 90 },
    { label: "No open blocker or critical defects", done: p.criticalOpen === 0 },
    { label: "Requirement coverage at least 80%", done: p.coverage !== null && cov >= 80 },
    { label: "A test plan is active", done: plans.some((x) => x.status === "active") },
  ]
  const ready = readiness.filter((r) => r.done).length

  const toggleStar = async () => {
    const next = !starred
    setStarred(next)
    const ok = await call(starProjectAction({ projectKey: p.key, starred: next }), { success: next ? "Added to starred" : "Removed from starred" })
    if (!ok) setStarred(!next)
    else router.refresh()
  }
  const save = async () => {
    setSaving(true)
    const ok = await call(updateProjectAction({ projectKey: p.key, name: name.trim(), description: desc || null, currentRelease: release.trim() || null }), { success: "Project settings saved" })
    setSaving(false)
    if (ok) router.refresh()
  }
  const addMember = async () => {
    if (!newMember.userId) return
    const ok = await call(setProjectMemberAction({ projectKey: p.key, ...newMember }), { success: `${userById(newMember.userId).name} added to ${p.name}` })
    if (ok) {
      setAddOpen(false)
      setNewMember({ userId: "", role: "QA_ENGINEER" })
      router.refresh()
    }
  }
  const changeRole = async (userId: string, role: ProjectRole) => {
    const ok = await call(setProjectMemberAction({ projectKey: p.key, userId, role }), { success: `${userById(userId).name} is now ${roleLabel[role]}` })
    if (ok) router.refresh()
  }
  const removeMember = async (userId: string) => {
    const ok = await call(removeProjectMemberAction({ projectKey: p.key, userId }), { success: `${userById(userId).name} removed` })
    if (ok) router.refresh()
  }
  const archive = async (status: "ARCHIVED" | "ACTIVE") => {
    const ok = await call(updateProjectAction({ projectKey: p.key, status }), { success: status === "ARCHIVED" ? `${p.name} archived` : `${p.name} restored` })
    if (ok) router.refresh()
  }
  const destroy = async () => {
    const ok = await call(deleteProjectAction({ projectKey: p.key }), { success: `${p.name} deleted` })
    if (ok) {
      router.push("/projects")
      router.refresh()
    }
  }
  return (
    <div className="flex flex-col gap-6">
      <Link href="/projects" className="inline-flex w-fit items-center gap-1.5 text-body-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" /> Projects</Link>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-xl font-mono text-body font-semibold text-[#0B0D12] shadow-card" style={{ background: p.color }}>{p.key}</span>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h1 className="text-heading-1">{name}</h1>
              {p.status === "archived" && <Badge variant="neutral">Archived</Badge>}
              <button onClick={toggleStar} aria-label="Star project" aria-pressed={starred} className="rounded-md p-1 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50">
                <Star className={starred ? "size-4 fill-warning text-warning" : "size-4 text-subtle-foreground"} />
              </button>
            </div>
            <div className="flex items-center gap-2 text-body-sm text-muted-foreground">
              <HealthBadge health={p.health} />{p.release && <span>Release {p.release}</span>}{p.lead && <> · <span>Lead {userById(p.lead).name}</span></>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {p.can["testcase:edit"] && <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}><Plus /> Test case</Button>}
          {p.can["ai:generate_tests"] && <Button size="sm" variant="soft" onClick={() => router.push(`/ai/studio?project=${p.key}`)}><Sparkles /> Generate</Button>}
          {p.can["execution:execute"] && <Button size="sm" onClick={() => router.push(plans[0] ? `/test-execution?plan=${plans[0].key}` : "/test-plans?new=1")}><Play /> Start run</Button>}
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList variant="line" className="mb-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="requirements">Requirements <Badge variant="neutral" className="ml-1">{reqs.length}</Badge></TabsTrigger>
          <TabsTrigger value="cases">Test cases <Badge variant="neutral" className="ml-1">{p.caseTotal}</Badge></TabsTrigger>
          <TabsTrigger value="defects">Open defects <Badge variant="neutral" className="ml-1">{defs.length}</Badge></TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
          {canManage && <TabsTrigger value="settings">Settings</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard index={0} label="Pass rate" value={p.passRate === null ? "—" : `${p.passRate}%`} icon={CheckCircle2} color="var(--success)" />
            <StatCard index={1} label="Coverage" value={p.coverage === null ? "—" : `${p.coverage}%`} icon={Target} color="var(--info)" />
            <StatCard index={2} label="Test cases" value={p.cases} icon={FlaskConical} color="var(--primary)" />
            <StatCard index={3} label="Open defects" value={p.openDefects} icon={Bug} color="var(--danger)" />
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader>
                <CardTitle>Execution trend</CardTitle>
                <CardDescription>Last 14 days</CardDescription>
                <CardAction><Legend items={[{ label: "Passed", color: "var(--success)" }, { label: "Failed", color: "var(--danger)" }]} /></CardAction>
              </CardHeader>
              <CardContent>
                <AreaChart data={p.trend} xKey="label" height={220} series={[{ key: "passed", label: "Passed", color: "var(--success)" }, { key: "failed", label: "Failed", color: "var(--danger)" }]} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Rocket className="size-4 text-primary" /> Release readiness</CardTitle>
                <CardDescription>{ready} of {readiness.length} gates passed{p.release ? ` for ${p.release}` : ""}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <SegmentedBar segments={[{ label: "Passed", value: ready, color: "var(--success)" }, { label: "Open", value: readiness.length - ready, color: "var(--border-strong)" }]} />
                {readiness.map((r) => (
                  <div key={r.label} className="flex items-center gap-2 text-body-sm">
                    <CheckCircle2 className={r.done ? "size-4 text-success" : "size-4 text-subtle-foreground"} />
                    <span className={r.done ? "text-foreground" : "text-muted-foreground"}>{r.label}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><CardTitle>Open test plans</CardTitle><CardAction><Button size="xs" variant="ghost" onClick={() => router.push(`/test-plans?project=${p.key}`)}>All plans</Button></CardAction></CardHeader>
            <CardContent className="flex flex-col gap-2">
              {plans.length === 0 && <p className="text-body-sm text-muted-foreground">No draft or active plans.</p>}
              {plans.map((pl) => (
                <Link key={pl.key} href={`/test-plans?open=${pl.key}`} className="grid items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-border-strong sm:grid-cols-[110px_1fr_200px_80px]">
                  <EntityKey>{pl.key}</EntityKey>
                  <span className="truncate text-body-sm font-medium">{pl.name}</span>
                  <SegmentedBar height={5} segments={[{ label: "Passed", value: pl.passed, color: "var(--success)" }, { label: "Failed", value: pl.failed, color: "var(--danger)" }, { label: "Blocked", value: pl.blocked, color: "var(--warning)" }, { label: "Untested", value: pl.untested, color: "var(--border-strong)" }]} />
                  <Badge variant={pl.status === "active" ? "info" : pl.status === "completed" ? "success" : "neutral"} className="capitalize sm:justify-self-end">{pl.status}</Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="requirements">
          <Card className="py-0">
            {reqs.map((r) => (
              <Link key={r.key} href={`/requirements?open=${r.key}`} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0 hover:bg-accent/40">
                <EntityKey>{r.key}</EntityKey><span className="flex-1 truncate text-body-sm">{r.title}</span><PriorityLabel priority={r.priority} /><Badge variant={r.coverage === 100 ? "success" : r.coverage ? "warning" : "danger"}>{r.coverage}%</Badge>
              </Link>
            ))}
          </Card>
        </TabsContent>

        <TabsContent value="cases">
          <Card className="py-0">
            {cases.slice(0, 15).map((c) => (
              <Link key={c.key} href={`/test-cases/${c.key}`} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0 hover:bg-accent/40">
                <EntityKey>{c.key}</EntityKey><span className="flex-1 truncate text-body-sm">{c.title}</span><PriorityLabel priority={c.priority} /><RunStatusBadge status={c.lastRun} />
              </Link>
            ))}
          </Card>
          {p.caseTotal > cases.length && <Button variant="ghost" size="sm" className="mt-2" onClick={() => router.push(`/test-cases?project=${p.key}`)}>View all {p.caseTotal} test cases</Button>}
        </TabsContent>

        <TabsContent value="defects">
          <Card className="py-0">
            {defs.map((d) => (
              <Link key={d.key} href={`/defects/${d.key}`} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0 hover:bg-accent/40">
                <EntityKey>{d.key}</EntityKey><span className="flex-1 truncate text-body-sm">{d.title}</span><SeverityBadge severity={d.severity} /><DefectStatusBadge status={d.status} /><span className="hidden w-14 text-right text-caption text-subtle-foreground sm:inline">{timeAgo(d.createdAt)}</span>
              </Link>
            ))}
          </Card>
        </TabsContent>

        <TabsContent value="members">
          <Card>
            <CardHeader>
              <CardTitle>{p.members.length} members</CardTitle>
              {canManage && (
                <CardAction>
                  <Button size="xs" variant="outline" onClick={() => (candidates.length ? setAddOpen(true) : toast("Everyone in the workspace is already a member"))}>
                    <UserPlus /> Add member
                  </Button>
                </CardAction>
              )}
            </CardHeader>
            <CardContent className="flex flex-col divide-y divide-border">
              {p.members.map(({ id, role }) => {
                const u = userById(id)
                return (
                  <div key={id} className="flex items-center gap-3 py-2.5">
                    <UserAvatar user={u} size="md" />
                    <div className="min-w-0 flex-1"><div className="truncate text-body-sm font-medium">{u.name}{id === p.lead && <span className="ml-2 text-caption text-muted-foreground">Project lead</span>}</div><div className="truncate text-caption text-muted-foreground">{u.title}</div></div>
                    {canManage ? (
                      <Select value={role} onValueChange={(v) => changeRole(id, v as ProjectRole)}>
                        <SelectTrigger size="sm" className="h-7 w-36 text-body-sm" aria-label={`Role for ${u.name}`}><SelectValue /></SelectTrigger>
                        <SelectContent>{(Object.keys(roleLabel) as ProjectRole[]).map((r) => <SelectItem key={r} value={r}>{roleLabel[r]}</SelectItem>)}</SelectContent>
                      </Select>
                    ) : (
                      <Badge variant="neutral">{roleLabel[role]}</Badge>
                    )}
                    {canManage && (
                      <Button size="icon-sm" variant="ghost" aria-label={`Remove ${u.name}`} onClick={() => confirm({ title: `Remove ${u.name}?`, description: `They lose access to ${p.name} but keep workspace access.`, confirmLabel: "Remove", destructive: true, onConfirm: () => removeMember(id) })}>
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </TabsContent>
        {canManage && (
          <TabsContent value="settings" className="flex flex-col gap-4">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Settings className="size-4" /> General</CardTitle></CardHeader>
              <CardContent className="grid max-w-xl gap-4">
                <Field label="Project name" htmlFor="ps-name"><Input id="ps-name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
                <Field label="Description" htmlFor="ps-desc"><Textarea id="ps-desc" value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
                <Field label="Current release" htmlFor="ps-rel" optional><Input id="ps-rel" value={release} onChange={(e) => setRelease(e.target.value)} placeholder="v4.13" /></Field>
                <Button className="justify-self-start" size="sm" disabled={saving || name.trim().length < 2} onClick={save}>{saving ? "Saving…" : "Save changes"}</Button>
              </CardContent>
            </Card>
            <Card className="border-danger/30">
              <CardHeader><CardTitle className="text-danger-foreground">Danger zone</CardTitle><CardDescription>Created {formatDate(p.createdAt, { month: "long", day: "numeric", year: "numeric" })}</CardDescription></CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-body-sm text-muted-foreground">{p.status === "archived" ? "Restore the project so people can work in it again." : "Archived projects are read-only and hidden from the project list."}</span>
                  <Button size="sm" variant="outline" onClick={() => archive(p.status === "archived" ? "ACTIVE" : "ARCHIVED")}>{p.status === "archived" ? "Restore project" : "Archive project"}</Button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-body-sm text-muted-foreground">Deleting a project removes all its cases, runs and defects.</span>
                  <Button size="sm" variant="destructive" onClick={() => confirm({ title: `Delete ${p.name}?`, description: `All ${p.cases} test cases, ${p.requirements} requirements and their history will be deleted.`, destructive: true, typeToConfirm: p.key, confirmLabel: "Delete project", onConfirm: destroy })}>
                    <Trash2 /> Delete project
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}      </Tabs>
      <CreateTestCaseDialog open={createOpen} onOpenChange={setCreateOpen} defaultProject={p.key} />
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add member to {p.name}</DialogTitle>
            <DialogDescription>They can work in this project with the role you choose.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <Field label="Person" htmlFor="am-user">
              <Select value={newMember.userId} onValueChange={(v) => setNewMember((m) => ({ ...m, userId: v }))}>
                <SelectTrigger id="am-user"><SelectValue placeholder="Choose someone" /></SelectTrigger>
                <SelectContent>{candidates.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Project role" htmlFor="am-role">
              <Select value={newMember.role} onValueChange={(v) => setNewMember((m) => ({ ...m, role: v as ProjectRole }))}>
                <SelectTrigger id="am-role"><SelectValue /></SelectTrigger>
                <SelectContent>{(Object.keys(roleLabel) as ProjectRole[]).map((r) => <SelectItem key={r} value={r}>{roleLabel[r]}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={addMember} disabled={!newMember.userId}>Add member</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </div>
  )
}
