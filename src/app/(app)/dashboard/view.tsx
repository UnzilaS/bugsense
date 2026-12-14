"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "motion/react"
import { CheckCircle2, PlayCircle, Bug, Target, Timer, ArrowRight, AlertTriangle, ShieldAlert, FlaskConical, FileText, ClipboardList, Activity, Repeat, CalendarClock } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { PageHeader, StatCard, UserAvatar, SegmentedBar } from "@/components/patterns/primitives"
import { EmptyState } from "@/components/patterns/feedback"
import { AreaChart, DonutChart, BarChart, Legend, RadialProgress } from "@/components/charts/charts"
import { EntityKey } from "@/components/patterns/status"
import { useWorkspace, toPerson } from "@/components/shell/workspace"
import { timeAgo } from "@/lib/format"

type Ref = { id: string; name: string; initials: string; avatarUrl?: string | null } | null
export type DashboardData = {
  totals: { projects: number; testCases: number; openDefects: number; criticalOpenDefects: number; activeRuns: number; passRate30d: number; requirementCoverage: number }
  projects: { key: string; name: string; color: string | null; testCases: number; openDefects: number; passRate: number; coverage: number }[]
  perProject: {
    key: string
    summary: { testCases: number; requirements: number; requirementCoverage: number; executions: number; passRate: number; openDefects: number; meanTimeToResolveHours: number | null }
    trend: { day: string; passed: number; failed: number; blocked: number }[]
    defectTrend: { day: string; opened: number; closed: number }[]
    severity: { severity: string; count: number }[]
  }[]
  activity: { id: string; actor: Ref; summary: string; action: string; entityType: string; entityId: string | null; entityKey: string | null; project: string | null; at: string }[]
  plans: { key: string; name: string; project: string; passed: number; failed: number; blocked: number; untested: number; total: number; latestRunId: string | null; end: string }[]
  uncovered: { key: string; title: string; project: string }[]
  coverage: { covered: number; partial: number; none: number; byProject: Record<string, { covered: number; partial: number; none: number }> }
}

const SEVERITIES = ["BLOCKER", "CRITICAL", "MAJOR", "MINOR", "TRIVIAL"]
const PALETTE = ["#8B7CFF", "#38BDF8", "#32C98A", "#F5B94C", "#F06475", "#A78BFA", "#22D3EE", "#FB923C"]

const activityIcon: Record<string, typeof Bug> = { Defect: Bug, TestCase: FlaskConical, TestRun: PlayCircle, TestExecution: PlayCircle, Requirement: FileText, TestPlan: ClipboardList, RegressionSuite: Repeat }

function hrefFor(a: DashboardData["activity"][number]) {
  const k = a.entityKey
  switch (a.entityType) {
    case "Defect": return k ? `/defects/${k}` : "/defects"
    case "TestCase": return k ? `/test-cases/${k}` : "/test-cases"
    case "Requirement": return k ? `/requirements?open=${k}` : "/requirements"
    case "TestPlan": return k ? `/test-plans?open=${k}` : "/test-plans"
    case "TestRun": return a.entityId ? `/test-execution?run=${a.entityId}` : "/test-execution"
    case "RegressionSuite": return "/regression"
    case "Project": return k ? `/projects/${k}` : "/projects"
    default: return a.project ? `/projects/${a.project}` : "/dashboard"
  }
}

function greeting(h: number) {
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"
}

export function DashboardView({ data }: { data: DashboardData }) {
  const router = useRouter()
  const { me } = useWorkspace()
  const [range, setRange] = React.useState("30d")
  const [project, setProject] = React.useState("all")
  const [now] = React.useState(() => new Date())

  const days = range === "7d" ? 7 : range === "14d" ? 14 : 30
  const scoped = project === "all" ? data.perProject : data.perProject.filter((p) => p.key === project)
  const scopedCards = project === "all" ? data.projects : data.projects.filter((p) => p.key === project)

  const trend = React.useMemo(() => {
    const byDay = new Map<string, { label: string; passed: number; failed: number; blocked: number }>()
    for (const p of scoped)
      for (const t of p.trend.slice(-days)) {
        const row = byDay.get(t.day) ?? { label: new Date(`${t.day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }), passed: 0, failed: 0, blocked: 0 }
        row.passed += t.passed
        row.failed += t.failed
        row.blocked += t.blocked
        byDay.set(t.day, row)
      }
    return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v)
  }, [scoped, days])

  const executed = trend.reduce((a, t) => a + t.passed + t.failed + t.blocked, 0)
  const passed = trend.reduce((a, t) => a + t.passed, 0)
  const passRate = executed ? Math.round((passed / executed) * 1000) / 10 : 0
  const openDefects = scoped.reduce((a, p) => a + p.summary.openDefects, 0)
  const mttrs = scoped.map((p) => p.summary.meanTimeToResolveHours).filter((x): x is number => x != null)
  const mttrDays = mttrs.length ? Math.round((mttrs.reduce((a, b) => a + b, 0) / mttrs.length / 24) * 10) / 10 : null
  const reqs = scoped.reduce((a, p) => a + p.summary.requirements, 0)
  const coverage = reqs ? Math.round(scoped.reduce((a, p) => a + p.summary.requirementCoverage * p.summary.requirements, 0) / reqs) : 0
  const cov = project === "all" ? data.coverage : data.coverage.byProject[project] ?? { covered: 0, partial: 0, none: 0 }
  const cases = scopedCards.reduce((a, p) => a + p.testCases, 0)
  const distribution = scopedCards.filter((p) => p.testCases > 0).map((p, i) => ({ name: p.name, value: p.testCases, color: p.color ?? PALETTE[i % PALETTE.length] }))

  const severity = SEVERITIES.map((s) => ({
    severity: s[0] + s.slice(1).toLowerCase(),
    open: scoped.reduce((a, p) => a + (p.severity.find((x) => x.severity === s)?.count ?? 0), 0),
  }))
  const defectFlow = scoped.reduce((a, p) => {
    for (const d of p.defectTrend.slice(-days)) {
      a.opened += d.opened
      a.closed += d.closed
    }
    return a
  }, { opened: 0, closed: 0 })

  const plans = data.plans.filter((p) => project === "all" || p.project === project)
  const overduePlans = plans.filter((p) => p.end && Date.parse(p.end) < now.getTime())
  const uncovered = data.uncovered.filter((r) => project === "all" || r.project === project)
  const critical = project === "all" ? data.totals.criticalOpenDefects : scoped.reduce((a, p) => a + p.severity.filter((x) => x.severity === "CRITICAL" || x.severity === "BLOCKER").reduce((s, x) => s + x.count, 0), 0)
  const attention = [
    critical > 0 && { id: "crit", tone: "danger" as const, icon: AlertTriangle, title: `${critical} critical or blocker defect${critical > 1 ? "s" : ""} open`, body: "These block release sign-off until they are resolved or downgraded.", action: "Review defects", href: "/defects" },
    overduePlans.length > 0 && { id: "late", tone: "warning" as const, icon: CalendarClock, title: `${overduePlans.length} active plan${overduePlans.length > 1 ? "s are" : " is"} past the end date`, body: overduePlans.slice(0, 2).map((p) => p.name).join(", "), action: "Open test plans", href: "/test-plans" },
    uncovered.length > 0 && { id: "cov", tone: "info" as const, icon: ShieldAlert, title: `${uncovered.length} approved requirement${uncovered.length > 1 ? "s have" : " has"} no tests`, body: uncovered.slice(0, 2).map((r) => `${r.key} “${r.title}”`).join(" and "), action: "Open requirements", href: "/requirements" },
  ].filter(Boolean) as { id: string; tone: "danger" | "warning" | "info"; icon: typeof Bug; title: string; body: string; action: string; href: string }[]
  const toneCls = { danger: "bg-danger/12 text-danger", warning: "bg-warning/14 text-warning", info: "bg-info/12 text-info" }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        title={`${greeting(now.getHours())}, ${me.name.split(" ")[0]}`}
        description={`Quality across your workspace. ${plans.length} plan${plans.length === 1 ? " is" : "s are"} active and ${data.totals.activeRuns} run${data.totals.activeRuns === 1 ? " is" : "s are"} in progress.`}
        actions={
          <>
            <Select value={project} onValueChange={setProject}>
              <SelectTrigger size="sm" className="w-44" aria-label="Project"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                {data.projects.map((p) => (
                  <SelectItem key={p.key} value={p.key}>
                    <span className="size-2 rounded-full" style={{ background: p.color ?? "var(--primary)" }} />
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Tabs value={range} onValueChange={setRange}>
              <TabsList className="h-7">
                <TabsTrigger value="7d" className="text-caption">7d</TabsTrigger>
                <TabsTrigger value="14d" className="text-caption">14d</TabsTrigger>
                <TabsTrigger value="30d" className="text-caption">30d</TabsTrigger>
              </TabsList>
            </Tabs>
          </>
        }
        className="pb-0"
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard index={0} label="Pass rate" value={executed ? `${passRate}%` : "–"} icon={CheckCircle2} color="var(--success)" series={trend.map((t) => { const n = t.passed + t.failed + t.blocked; return n ? Math.round((t.passed / n) * 100) : 0 })} />
        <StatCard index={1} label="Tests executed" value={executed.toLocaleString()} icon={PlayCircle} color="var(--primary)" series={trend.map((t) => t.passed + t.failed + t.blocked)} />
        <StatCard index={2} label="Open defects" value={openDefects} icon={Bug} color="var(--danger)" />
        <StatCard index={3} label="Requirement coverage" value={`${coverage}%`} icon={Target} color="var(--info)" />
        <StatCard index={4} label="Active runs" value={data.totals.activeRuns} icon={Activity} color="var(--primary)" />
        <StatCard index={5} label="Mean time to resolve" value={mttrDays ?? "–"} unit={mttrDays != null ? "days" : undefined} icon={Timer} color="var(--warning)" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Test execution trend</CardTitle>
            <CardDescription>Daily results across {project === "all" ? "all projects" : scopedCards[0]?.name}, last {days} days</CardDescription>
            <CardAction>
              <Legend items={[{ label: "Passed", color: "var(--success)" }, { label: "Failed", color: "var(--danger)" }, { label: "Blocked", color: "var(--warning)" }]} />
            </CardAction>
          </CardHeader>
          <CardContent>
            {executed === 0 ? (
              <EmptyState compact icon={PlayCircle} title="No tests run in this period" description="Results appear here as soon as someone completes a test." className="h-60 border-0" />
            ) : (
              <AreaChart
                data={trend}
                xKey="label"
                height={250}
                series={[
                  { key: "passed", label: "Passed", color: "var(--success)" },
                  { key: "failed", label: "Failed", color: "var(--danger)" },
                  { key: "blocked", label: "Blocked", color: "var(--warning)" },
                ]}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Test cases by project</CardTitle>
            <CardDescription>{cases.toLocaleString()} cases in the repository</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-5">
            {distribution.length ? (
              <>
                <DonutChart data={distribution} centerValue={cases.toLocaleString()} centerLabel="test cases" />
                <div className="grid w-full grid-cols-2 gap-x-4 gap-y-2">
                  {distribution.map((d) => (
                    <div key={d.name} className="flex items-center gap-2 text-caption">
                      <span className="size-2 rounded-[3px]" style={{ background: d.color }} />
                      <span className="truncate text-muted-foreground">{d.name}</span>
                      <span className="ml-auto text-foreground tabular-nums">{Math.round((d.value / cases) * 100)}%</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <EmptyState compact icon={FlaskConical} title="No test cases yet" className="border-0" />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Open defects by severity</CardTitle>
            <CardDescription>{defectFlow.opened} opened and {defectFlow.closed} closed in the last {days} days</CardDescription>
            <CardAction><Button size="xs" variant="ghost" onClick={() => router.push("/analytics/defects")}>Details <ArrowRight /></Button></CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <BarChart data={severity} xKey="severity" height={300} series={[{ key: "open", label: "Open", color: "var(--danger)" }]} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Requirement coverage</CardTitle>
            <CardDescription>{cov.covered} of {cov.covered + cov.partial + cov.none} requirements fully covered</CardDescription>
            <CardAction><Button size="xs" variant="ghost" onClick={() => router.push("/analytics/coverage")}>Details <ArrowRight /></Button></CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center gap-4 rounded-lg border border-border bg-elevated/40 p-3">
              <RadialProgress value={coverage} size={60} color="var(--info)" />
              <div className="flex flex-1 flex-col gap-2">
                <SegmentedBar segments={[{ label: "Covered", value: cov.covered, color: "var(--success)" }, { label: "Partial", value: cov.partial, color: "var(--warning)" }, { label: "Uncovered", value: cov.none, color: "var(--danger)" }]} />
                <Legend items={[{ label: "Covered", color: "var(--success)" }, { label: "Partial", color: "var(--warning)" }, { label: "None", color: "var(--danger)" }]} />
              </div>
            </div>
            <div className="flex flex-col gap-2.5">
              {scopedCards.map((p) => (
                <Link key={p.key} href={`/projects/${p.key}`} className="group flex items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                  <span className="w-28 truncate text-body-sm text-foreground group-hover:text-primary">{p.name}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <motion.div className="h-full rounded-full" style={{ background: p.coverage >= 85 ? "var(--success)" : p.coverage >= 70 ? "var(--info)" : "var(--warning)" }} initial={{ width: 0 }} animate={{ width: `${p.coverage}%` }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} />
                  </div>
                  <span className="w-9 text-right text-caption text-muted-foreground tabular-nums">{Math.round(p.coverage)}%</span>
                </Link>
              ))}
            </div>
            {uncovered.length > 0 && (
              <div className="flex flex-col gap-1 border-t border-border pt-3">
                <span className="text-micro text-subtle-foreground uppercase">Needs tests</span>
                {uncovered.slice(0, 3).map((r) => (
                  <Link key={r.key} href={`/requirements?open=${r.key}`} className="flex items-center gap-2 rounded-md px-1 py-1 text-body-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50">
                    <EntityKey>{r.key}</EntityKey>
                    <span className="truncate text-foreground">{r.title}</span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 xl:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><AlertTriangle className="size-4 text-warning" /> Needs attention</CardTitle>
            <CardDescription>Release risks from defects, plans and coverage</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            {attention.map((ins) => (
              <div key={ins.id} className="rounded-lg border border-border bg-card p-3">
                <div className="flex items-start gap-2.5">
                  <span className={`grid size-6 shrink-0 place-items-center rounded-md ${toneCls[ins.tone]}`}><ins.icon className="size-3.5" /></span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-body-sm font-medium text-foreground">{ins.title}</span>
                    <span className="line-clamp-2 text-caption text-muted-foreground">{ins.body}</span>
                    <Button size="xs" variant="soft" className="mt-1.5 self-start" onClick={() => router.push(ins.href)}>{ins.action}</Button>
                  </div>
                </div>
              </div>
            ))}
            {attention.length === 0 && <EmptyState compact icon={CheckCircle2} title="Nothing needs attention" description="No critical defects, late plans or uncovered approved requirements." className="py-8" />}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>What your team did lately</CardDescription>
            <CardAction><Button size="xs" variant="ghost" onClick={() => router.push("/notifications")}>Notifications <ArrowRight /></Button></CardAction>
          </CardHeader>
          <CardContent>
            {data.activity.length === 0 ? (
              <EmptyState compact icon={Activity} title="No activity yet" className="border-0" />
            ) : (
              <ol className="relative flex flex-col">
                <span className="absolute top-2 bottom-2 left-[15px] w-px bg-border" aria-hidden />
                {data.activity.map((a, i) => {
                  const u = a.actor ? toPerson(a.actor) : null
                  const Icon = activityIcon[a.entityType] ?? Activity
                  return (
                    <motion.li key={a.id} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className="relative flex items-start gap-3 py-2">
                      <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full border border-border bg-card"><Icon className="size-3.5 text-muted-foreground" /></span>
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 pt-1.5 text-body-sm">
                        {u && <UserAvatar user={u} size="xs" className="ring-0" />}
                        <span className="font-medium text-foreground">{u?.name ?? "BugSense"}</span>
                        <span className="text-muted-foreground">{a.action.split(".").pop()?.replace(/_/g, " ")}</span>
                        <Link href={hrefFor(a)} className="truncate text-foreground underline-offset-4 hover:text-primary hover:underline">
                          {a.entityKey ? `${a.entityKey} ` : ""}{a.summary}
                        </Link>
                      </div>
                      <span className="shrink-0 pt-1.5 text-caption text-subtle-foreground">{timeAgo(a.at)}</span>
                    </motion.li>
                  )
                })}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active test plans</CardTitle>
            <CardDescription>Progress toward release</CardDescription>
            <CardAction><Button size="xs" variant="ghost" onClick={() => router.push("/test-plans")}>All plans <ArrowRight /></Button></CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {plans.length === 0 && <EmptyState compact icon={ClipboardList} title="No active plans" className="border-0" />}
            {plans.map((p) => {
              const done = p.passed + p.failed + p.blocked
              return (
                <Link key={p.key} href={p.latestRunId ? `/test-execution?run=${p.latestRunId}` : `/test-plans?open=${p.key}`} className="flex flex-col gap-2 rounded-lg border border-border p-3 outline-none transition-colors hover:border-border-strong hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring/50">
                  <div className="flex items-center gap-2">
                    <EntityKey>{p.key}</EntityKey>
                    <span className="truncate text-body-sm font-medium text-foreground">{p.name}</span>
                    <Badge variant={p.failed > done / 5 ? "danger" : "info"} className="ml-auto">{p.total ? Math.round((done / p.total) * 100) : 0}%</Badge>
                  </div>
                  <SegmentedBar height={5} segments={[{ label: "Passed", value: p.passed, color: "var(--success)" }, { label: "Failed", value: p.failed, color: "var(--danger)" }, { label: "Blocked", value: p.blocked, color: "var(--warning)" }, { label: "Untested", value: p.untested, color: "var(--border-strong)" }]} />
                  <div className="flex gap-3 text-caption text-muted-foreground tabular-nums">
                    <span>{p.passed} passed</span>
                    <span className="text-danger-foreground">{p.failed} failed</span>
                    <span>{p.untested} left</span>
                  </div>
                </Link>
              )
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
