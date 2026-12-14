"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "motion/react"
import { toast } from "sonner"
import {
  CheckCircle2,
  PlayCircle,
  Bug,
  Target,
  Sparkles,
  Timer,
  FileDown,
  ArrowRight,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
  X,
  AlertTriangle,
  TrendingUp,
  ShieldAlert,
  FlaskConical,
  FileText,
  ClipboardList,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { PageHeader, StatCard, UserAvatar, SegmentedBar } from "@/components/patterns/primitives"
import { CardSkeleton, ChartSkeleton, useSimulatedLoading, EmptyState } from "@/components/patterns/feedback"
import { AreaChart, DonutChart, BarChart, Legend, RadialProgress } from "@/components/charts/charts"
import { EntityKey } from "@/components/patterns/status"
import { timeAgo } from "@/lib/format"
import {
  activity,
  currentUser,
  defectSeverity,
  executionTrend,
  kpis,
  projects,
  testDistribution,
  testPlans,
  userById,
  requirements,
} from "@/mocks/data"

const insightsSeed = [
  {
    id: "i1",
    tone: "danger" as const,
    icon: AlertTriangle,
    title: "Refund flows are under-tested this release",
    body: "3 merged PRs touched refunds this week, but only 61% of refund cases ran on Staging. 7 cases are recommended for tonight's regression.",
    action: "Add 7 cases to regression",
    href: "/regression",
  },
  {
    id: "i2",
    tone: "warning" as const,
    icon: TrendingUp,
    title: "Mobile pass rate is trending down",
    body: "Mobile critical paths dropped from 91% to 84% over 7 runs. Most failures cluster in Transfers on Android 16.",
    action: "Open defect analytics",
    href: "/analytics/defects",
  },
  {
    id: "i3",
    tone: "info" as const,
    icon: ShieldAlert,
    title: "2 requirements have no tests",
    body: "ONB-R-116 “Resume onboarding from email magic link” and ADM-R-123 “Audit log export as CSV” are approved but uncovered.",
    action: "Generate test cases",
    href: "/ai/studio",
  },
]

const toneCls = {
  danger: "bg-danger/12 text-danger",
  warning: "bg-warning/14 text-warning",
  info: "bg-info/12 text-info",
}

const activityIcon = {
  case: FlaskConical,
  defect: Bug,
  run: PlayCircle,
  ai: Sparkles,
  requirement: FileText,
  plan: ClipboardList,
}

export function DashboardView() {
  const router = useRouter()
  const loading = useSimulatedLoading(600)
  const [range, setRange] = React.useState("30d")
  const [project, setProject] = React.useState("all")
  const [insights, setInsights] = React.useState(insightsSeed)
  const [refreshing, setRefreshing] = React.useState(false)

  const days = range === "7d" ? 7 : range === "14d" ? 14 : 30
  const trend = executionTrend.slice(-days)
  const totalDist = testDistribution.reduce((a, d) => a + d.value, 0)
  const scopedProjects = project === "all" ? projects : projects.filter((p) => p.key === project)
  const coverageAvg = Math.round(scopedProjects.reduce((a, p) => a + p.coverage, 0) / scopedProjects.length)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={new Date("2026-12-14").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        title={`Good morning, ${currentUser.name.split(" ")[0]}`}
        description="Quality across your workspace. 3 plans are active and Payments v4.12 ships in 4 days."
        actions={
          <>
            <Select value={project} onValueChange={setProject}>
              <SelectTrigger size="sm" className="w-44" aria-label="Project">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.key} value={p.key}>
                    <span className="size-2 rounded-full" style={{ background: p.color }} />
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
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                toast.promise(new Promise((r) => setTimeout(r, 1200)), {
                  loading: "Preparing quality report…",
                  success: "Report ready. Open it in Execution Reports.",
                  error: "Export failed",
                })
              }
            >
              <FileDown /> Export
            </Button>
          </>
        }
        className="pb-0"
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)
        ) : (
          <>
            <StatCard index={0} label="Pass rate" value={`${kpis.passRate.value}%`} delta={kpis.passRate.delta} icon={CheckCircle2} color="var(--success)" series={kpis.passRate.series} />
            <StatCard index={1} label="Tests executed" value={kpis.executed.value.toLocaleString()} delta={kpis.executed.delta} icon={PlayCircle} color="var(--primary)" series={kpis.executed.series} />
            <StatCard index={2} label="Open defects" value={kpis.openDefects.value} delta={kpis.openDefects.delta} invertDelta icon={Bug} color="var(--danger)" series={kpis.openDefects.series} />
            <StatCard index={3} label="Requirement coverage" value={`${coverageAvg}%`} delta={kpis.coverage.delta} icon={Target} color="var(--info)" series={kpis.coverage.series} />
            <StatCard index={4} label="AI cases accepted" value={kpis.aiAccepted.value} delta={kpis.aiAccepted.delta} icon={Sparkles} color="var(--primary)" series={kpis.aiAccepted.series} />
            <StatCard index={5} label="Mean time to resolve" value={kpis.mttr.value} unit="days" delta={kpis.mttr.delta} invertDelta icon={Timer} color="var(--warning)" series={kpis.mttr.series} deltaLabel="vs last 30d" />
          </>
        )}
      </div>

      {/* Trend + distribution */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Test execution trend</CardTitle>
            <CardDescription>Daily results across all active plans, last {days} days</CardDescription>
            <CardAction>
              <Legend
                items={[
                  { label: "Passed", color: "var(--success)" },
                  { label: "Failed", color: "var(--danger)" },
                  { label: "Blocked", color: "var(--warning)" },
                ]}
              />
            </CardAction>
          </CardHeader>
          <CardContent>
            {loading ? (
              <ChartSkeleton className="h-60 border-0 p-0" />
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
            <CardTitle>Test distribution</CardTitle>
            <CardDescription>{totalDist.toLocaleString()} active cases by type</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-5">
            <DonutChart data={testDistribution} centerValue={totalDist.toLocaleString()} centerLabel="test cases" />
            <div className="grid w-full grid-cols-2 gap-x-4 gap-y-2">
              {testDistribution.map((d) => (
                <div key={d.name} className="flex items-center gap-2 text-caption">
                  <span className="size-2 rounded-[3px]" style={{ background: d.color }} />
                  <span className="text-muted-foreground">{d.name}</span>
                  <span className="ml-auto text-foreground tabular-nums">{Math.round((d.value / totalDist) * 100)}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Severity + coverage + AI insights */}
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Defects by severity</CardTitle>
            <CardDescription>Open vs resolved this quarter</CardDescription>
            <CardAction>
              <Button size="xs" variant="ghost" onClick={() => router.push("/analytics/defects")}>
                Details <ArrowRight />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <BarChart
              data={defectSeverity}
              xKey="severity"
              height={300}
              series={[
                { key: "open", label: "Open", color: "var(--danger)" },
                { key: "resolved", label: "Resolved", color: "color-mix(in oklab, var(--muted-foreground) 55%, transparent)" },
              ]}
            />
            <Legend items={[{ label: "Open", color: "var(--danger)" }, { label: "Resolved", color: "color-mix(in oklab, var(--muted-foreground) 55%, transparent)" }]} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Requirement coverage</CardTitle>
            <CardDescription>
              {requirements.filter((r) => r.coverage === 100).length} of {requirements.length} requirements fully covered
            </CardDescription>
            <CardAction>
              <Button size="xs" variant="ghost" onClick={() => router.push("/analytics/coverage")}>
                Details <ArrowRight />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center gap-4 rounded-lg border border-border bg-elevated/40 p-3">
              <RadialProgress value={coverageAvg} size={60} color="var(--info)" />
              <div className="flex flex-1 flex-col gap-2">
                <SegmentedBar
                  segments={[
                    { label: "Covered", value: requirements.filter((r) => r.coverage === 100).length, color: "var(--success)" },
                    { label: "Partial", value: requirements.filter((r) => r.coverage > 0 && r.coverage < 100).length, color: "var(--warning)" },
                    { label: "Uncovered", value: requirements.filter((r) => r.coverage === 0).length, color: "var(--danger)" },
                  ]}
                />
                <Legend
                  items={[
                    { label: "Covered", color: "var(--success)" },
                    { label: "Partial", color: "var(--warning)" },
                    { label: "None", color: "var(--danger)" },
                  ]}
                />
              </div>
            </div>
            <div className="flex flex-col gap-2.5">
              {scopedProjects.map((p) => (
                <Link key={p.key} href={`/projects/${p.key}`} className="group flex items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                  <span className="w-28 truncate text-body-sm text-foreground group-hover:text-primary">{p.name}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: p.coverage >= 85 ? "var(--success)" : p.coverage >= 70 ? "var(--info)" : "var(--warning)" }}
                      initial={{ width: 0 }}
                      animate={{ width: `${p.coverage}%` }}
                      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>
                  <span className="w-9 text-right text-caption text-muted-foreground tabular-nums">{p.coverage}%</span>
                </Link>
              ))}
            </div>
            <div className="flex flex-col gap-1 border-t border-border pt-3">
              <span className="text-micro text-subtle-foreground uppercase">Needs tests</span>
              {requirements
                .filter((r) => r.coverage === 0)
                .slice(0, 3)
                .map((r) => (
                  <Link key={r.key} href={`/requirements?open=${r.key}`} className="flex items-center gap-2 rounded-md px-1 py-1 text-body-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50">
                    <EntityKey>{r.key}</EntityKey>
                    <span className="truncate text-foreground">{r.title}</span>
                  </Link>
                ))}
            </div>
          </CardContent>
        </Card>

        <Card className="relative lg:col-span-2 xl:col-span-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-brand-glow" />
          <CardHeader className="relative">
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" /> AI quality insights
            </CardTitle>
            <CardDescription>From the last 24h of runs, commits and defects</CardDescription>
            <CardAction>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Refresh insights"
                onClick={() => {
                  setRefreshing(true)
                  setTimeout(() => {
                    setInsights(insightsSeed)
                    setRefreshing(false)
                    toast.success("Insights refreshed")
                  }, 900)
                }}
              >
                <RefreshCw className={refreshing ? "animate-spin" : ""} />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="relative flex flex-col gap-2.5">
            <AnimatePresence initial={false}>
              {insights.map((ins) => {
                const Icon = ins.icon
                return (
                  <motion.div
                    key={ins.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0, marginTop: -10 }}
                    className="group rounded-lg border border-border bg-card p-3 transition-colors hover:border-border-strong"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className={`grid size-6 shrink-0 place-items-center rounded-md ${toneCls[ins.tone]}`}>
                        <Icon className="size-3.5" />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="text-body-sm font-medium text-foreground">{ins.title}</span>
                        <span className="text-caption text-muted-foreground">{ins.body}</span>
                        <div className="mt-1.5 flex items-center gap-1">
                          <Button size="xs" variant="soft" onClick={() => router.push(ins.href)}>
                            {ins.action}
                          </Button>
                          <Button size="icon-xs" variant="ghost" aria-label="Helpful" onClick={() => toast("Thanks, this improves future insights")}>
                            <ThumbsUp />
                          </Button>
                          <Button size="icon-xs" variant="ghost" aria-label="Not helpful" onClick={() => toast("Got it, we'll show fewer like this")}>
                            <ThumbsDown />
                          </Button>
                        </div>
                      </div>
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                        aria-label="Dismiss insight"
                        onClick={() => setInsights((xs) => xs.filter((x) => x.id !== ins.id))}
                      >
                        <X />
                      </Button>
                    </div>
                  </motion.div>
                )
              })}
            </AnimatePresence>
            {insights.length === 0 && (
              <EmptyState compact icon={Sparkles} title="No open insights" description="You've handled everything. New insights appear after the next run." className="py-8" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Activity + plans */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>What your team did today</CardDescription>
            <CardAction>
              <Button size="xs" variant="ghost" onClick={() => router.push("/notifications")}>
                View all <ArrowRight />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <ol className="relative flex flex-col">
              <span className="absolute top-2 bottom-2 left-[15px] w-px bg-border" aria-hidden />
              {activity.map((a, i) => {
                const u = userById(a.actor)
                const Icon = activityIcon[a.kind]
                return (
                  <motion.li
                    key={a.id}
                    initial={{ opacity: 0, x: -4 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="relative flex items-start gap-3 py-2"
                  >
                    <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full border border-border bg-card">
                      <Icon className="size-3.5 text-muted-foreground" />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 pt-1.5 text-body-sm">
                      <UserAvatar user={u} size="xs" className="ring-0" />
                      <span className="font-medium text-foreground">{u.name}</span>
                      <span className="text-muted-foreground">{a.verb}</span>
                      <Link href={a.targetHref} className="truncate text-foreground underline-offset-4 hover:text-primary hover:underline">
                        {a.target}
                      </Link>
                    </div>
                    <span className="shrink-0 pt-1.5 text-caption text-subtle-foreground">{timeAgo(a.at)}</span>
                  </motion.li>
                )
              })}
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active test plans</CardTitle>
            <CardDescription>Progress toward release</CardDescription>
            <CardAction>
              <Button size="xs" variant="ghost" onClick={() => router.push("/test-plans")}>
                All plans <ArrowRight />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {testPlans
              .filter((p) => p.status === "active")
              .map((p) => {
                const done = p.passed + p.failed + p.blocked
                return (
                  <Link
                    key={p.key}
                    href="/test-execution"
                    className="flex flex-col gap-2 rounded-lg border border-border p-3 outline-none transition-colors hover:border-border-strong hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <div className="flex items-center gap-2">
                      <EntityKey>{p.key}</EntityKey>
                      <span className="truncate text-body-sm font-medium text-foreground">{p.name}</span>
                      <Badge variant={p.failed > 15 ? "danger" : "info"} className="ml-auto">
                        {Math.round((done / p.total) * 100)}%
                      </Badge>
                    </div>
                    <SegmentedBar
                      height={5}
                      segments={[
                        { label: "Passed", value: p.passed, color: "var(--success)" },
                        { label: "Failed", value: p.failed, color: "var(--danger)" },
                        { label: "Blocked", value: p.blocked, color: "var(--warning)" },
                        { label: "Untested", value: p.untested, color: "var(--border-strong)" },
                      ]}
                    />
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
