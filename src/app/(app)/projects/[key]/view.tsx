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
import { Switch } from "@/components/ui/switch"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { StatCard, UserAvatar, SegmentedBar, Field } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { EntityKey, SeverityBadge, DefectStatusBadge, RunStatusBadge, PriorityLabel, HealthBadge } from "@/components/patterns/status"
import { AreaChart, Legend } from "@/components/charts/charts"
import { CreateTestCaseDialog } from "@/components/patterns/entity-forms"
import { projectByKey, requirements, testCases, defects, testPlans, executionTrend, userById, users } from "@/mocks/data"

export function ProjectDetailView({ projectKey }: { projectKey: string }) {
  const router = useRouter()
  const p = projectByKey(projectKey)!
  const reqs = requirements.filter((r) => r.project === p.key)
  const cases = testCases.filter((c) => c.project === p.key)
  const defs = defects.filter((d) => d.project === p.key)
  const plans = testPlans.filter((x) => x.project === p.key)
  const [members, setMembers] = React.useState(p.members)
  const [starred, setStarred] = React.useState(p.starred)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const [name, setName] = React.useState(p.name)
  const [desc, setDesc] = React.useState(p.description)

  const readiness = [
    { label: "All critical cases executed", done: p.passRate > 85 },
    { label: "No open critical defects", done: !defs.some((d) => d.severity === "critical" && !["resolved", "closed"].includes(d.status)) },
    { label: "Requirement coverage ≥ 80%", done: p.coverage >= 80 },
    { label: "Regression suite green", done: p.health === "healthy" },
  ]
  const ready = readiness.filter((r) => r.done).length

  return (
    <div className="flex flex-col gap-6">
      <Link href="/projects" className="inline-flex w-fit items-center gap-1.5 text-body-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" /> Projects</Link>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-xl font-mono text-body font-semibold text-[#0B0D12] shadow-card" style={{ background: p.color }}>{p.key}</span>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h1 className="text-heading-1">{name}</h1>
              <button onClick={() => { setStarred(!starred); toast(starred ? "Removed from starred" : "Added to starred") }} aria-label="Star project" aria-pressed={starred} className="rounded-md p-1 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50">
                <Star className={starred ? "size-4 fill-warning text-warning" : "size-4 text-subtle-foreground"} />
              </button>
            </div>
            <div className="flex items-center gap-2 text-body-sm text-muted-foreground">
              <HealthBadge health={p.health} /> <span>Release {p.release}</span> · <span>Lead {userById(p.lead).name}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}><Plus /> Test case</Button>
          <Button size="sm" variant="soft" onClick={() => router.push("/ai/studio")}><Sparkles /> Generate</Button>
          <Button size="sm" onClick={() => router.push("/test-execution")}><Play /> Start run</Button>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList variant="line" className="mb-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="requirements">Requirements <Badge variant="neutral" className="ml-1">{reqs.length}</Badge></TabsTrigger>
          <TabsTrigger value="cases">Test cases <Badge variant="neutral" className="ml-1">{cases.length}</Badge></TabsTrigger>
          <TabsTrigger value="defects">Defects <Badge variant="neutral" className="ml-1">{defs.length}</Badge></TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard index={0} label="Pass rate" value={`${p.passRate}%`} delta={1.4} icon={CheckCircle2} color="var(--success)" />
            <StatCard index={1} label="Coverage" value={`${p.coverage}%`} delta={3} icon={Target} color="var(--info)" />
            <StatCard index={2} label="Test cases" value={p.cases} delta={6.2} icon={FlaskConical} color="var(--primary)" />
            <StatCard index={3} label="Open defects" value={p.openDefects} delta={-4.1} invertDelta icon={Bug} color="var(--danger)" />
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader>
                <CardTitle>Execution trend</CardTitle>
                <CardDescription>Last 14 days</CardDescription>
                <CardAction><Legend items={[{ label: "Passed", color: "var(--success)" }, { label: "Failed", color: "var(--danger)" }]} /></CardAction>
              </CardHeader>
              <CardContent>
                <AreaChart data={executionTrend.slice(-14).map((d) => ({ ...d, passed: Math.round(d.passed / 3), failed: Math.round(d.failed / 3) }))} xKey="label" height={220} series={[{ key: "passed", label: "Passed", color: "var(--success)" }, { key: "failed", label: "Failed", color: "var(--danger)" }]} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Rocket className="size-4 text-primary" /> Release readiness</CardTitle>
                <CardDescription>{ready} of {readiness.length} gates passed for {p.release}</CardDescription>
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
            <CardHeader><CardTitle>Test plans</CardTitle><CardAction><Button size="xs" variant="ghost" onClick={() => router.push("/test-plans")}>All plans</Button></CardAction></CardHeader>
            <CardContent className="flex flex-col gap-2">
              {plans.map((pl) => (
                <Link key={pl.key} href="/test-plans" className="grid items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-border-strong sm:grid-cols-[110px_1fr_200px_80px]">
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
          {cases.length > 15 && <Button variant="ghost" size="sm" className="mt-2" onClick={() => router.push("/test-cases")}>View all {cases.length} test cases</Button>}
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
              <CardTitle>{members.length} members</CardTitle>
              <CardAction>
                <Button size="xs" variant="outline" onClick={() => { const next = users.find((u) => !members.includes(u.id) && u.status === "active"); if (next) { setMembers((m) => [...m, next.id]); toast.success(`${next.name} added to ${p.name}`) } else toast("Everyone is already a member") }}>
                  <UserPlus /> Add member
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col divide-y divide-border">
              {members.map((id) => {
                const u = userById(id)
                return (
                  <div key={id} className="flex items-center gap-3 py-2.5">
                    <UserAvatar user={u} size="md" />
                    <div className="flex-1"><div className="text-body-sm font-medium">{u.name}</div><div className="text-caption text-muted-foreground">{u.title}</div></div>
                    <Badge variant="neutral">{id === p.lead ? "Project lead" : u.role}</Badge>
                    <Button size="icon-sm" variant="ghost" aria-label={`Remove ${u.name}`} disabled={id === p.lead} onClick={() => confirm({ title: `Remove ${u.name}?`, description: `They lose access to ${p.name} but keep workspace access.`, confirmLabel: "Remove", destructive: true, onConfirm: () => { setMembers((m) => m.filter((x) => x !== id)); toast.success(`${u.name} removed`) } })}>
                      <Trash2 />
                    </Button>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="flex flex-col gap-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Settings className="size-4" /> General</CardTitle></CardHeader>
            <CardContent className="grid max-w-xl gap-4">
              <Field label="Project name" htmlFor="ps-name"><Input id="ps-name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Description" htmlFor="ps-desc"><Textarea id="ps-desc" value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
              <label className="flex items-center justify-between gap-4 text-body-sm"><span>Require review for AI-generated cases</span><Switch defaultChecked /></label>
              <label className="flex items-center justify-between gap-4 text-body-sm"><span>Block release when critical defects are open</span><Switch defaultChecked /></label>
              <Button className="justify-self-start" size="sm" onClick={() => toast.success("Project settings saved")}>Save changes</Button>
            </CardContent>
          </Card>
          <Card className="border-danger/30">
            <CardHeader><CardTitle className="text-danger-foreground">Danger zone</CardTitle><CardDescription>Created {formatDate("2026-03-02T00:00:00Z", { month: "long", day: "numeric", year: "numeric" })}</CardDescription></CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-body-sm text-muted-foreground">Deleting a project removes all its cases, runs and defects.</span>
              <Button size="sm" variant="destructive" onClick={() => confirm({ title: `Delete ${p.name}?`, description: `All ${p.cases} test cases, ${p.requirements} requirements and their history will be permanently deleted.`, destructive: true, typeToConfirm: p.key, confirmLabel: "Delete project", onConfirm: () => { toast.success(`${p.name} deleted`); router.push("/projects") } })}>
                <Trash2 /> Delete project
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <CreateTestCaseDialog open={createOpen} onOpenChange={setCreateOpen} defaultProject={p.key} />
      {confirmDialog}
    </div>
  )
}
