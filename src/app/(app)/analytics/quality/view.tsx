"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Gauge, PlayCircle, Bug, Timer, Shuffle } from "lucide-react"

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AnalyticsToolbar } from "@/components/patterns/analytics-toolbar"
import { PageHeader, StatCard, Sparkline } from "@/components/patterns/primitives"
import { EmptyState } from "@/components/patterns/feedback"
import { HealthBadge } from "@/components/patterns/status"
import { AreaChart, HBarList, Legend, RadialProgress } from "@/components/charts/charts"
import { downloadCsv } from "@/lib/download"
import type { AnalyticsData } from "../_lib/load"
import { executionTrend, healthOf, mttrDays, scope } from "../_lib/agg"

export function QualityAnalyticsView({ data }: { data: AnalyticsData }) {
  const [range, setRange] = React.useState("30d")
  const [project, setProject] = React.useState("all")
  const days = Number(range.replace("d", ""))
  const scoped = scope(data, project)
  const trend = executionTrend(scoped, days)

  const executed = trend.reduce((a, t) => a + t.passed + t.failed + t.blocked, 0)
  const passed = trend.reduce((a, t) => a + t.passed, 0)
  const passRate = executed ? Math.round((passed / executed) * 1000) / 10 : 0
  const cases = scoped.reduce((a, p) => a + p.testCases, 0)
  const openDefects = scoped.reduce((a, p) => a + p.openDefects, 0)
  const reqs = scoped.reduce((a, p) => a + p.analytics.summary.requirements, 0)
  const coverage = reqs ? Math.round(scoped.reduce((a, p) => a + p.analytics.summary.requirementCoverage * p.analytics.summary.requirements, 0) / reqs) : 0
  const criticals = scoped.reduce((a, p) => a + p.analytics.openDefectsBySeverity.filter((s) => s.severity === "CRITICAL" || s.severity === "BLOCKER").reduce((s, x) => s + x.count, 0), 0)
  const criticalScore = Math.max(0, 100 - criticals * 10)
  const score = Math.round((executed ? passRate : 0) * 0.45 + coverage * 0.35 + criticalScore * 0.2)
  const mttr = mttrDays(scoped)

  const failing = scoped
    .flatMap((p) => p.analytics.topFailingCases.map((c) => ({ ...c, project: p.key })))
    .filter((c) => c.key)
    .sort((a, b) => b.failures - a.failures)
    .slice(0, 6)

  const exportCsv = () => {
    downloadCsv(`quality-${project}-${range}.csv`, [["date", "passed", "failed", "blocked", "pass_rate"], ...trend.map((d) => [d.day, d.passed, d.failed, d.blocked, d.rate])])
    toast.success("Export started", { description: `quality-${project}-${range}.csv` })
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Quality analytics" description="How healthy each product is, where quality is slipping and what changed." className="pb-0" actions={<AnalyticsToolbar ranges={["7d", "14d", "30d", "90d"]} range={range} setRange={setRange} project={project} setProject={setProject} onExport={exportCsv} />} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Pass rate" value={executed ? `${passRate}%` : "–"} series={trend.map((t) => t.rate)} icon={Gauge} color="var(--success)" />
        <StatCard index={1} label="Tests executed" value={executed.toLocaleString()} series={trend.map((t) => t.passed + t.failed + t.blocked)} icon={PlayCircle} color="var(--primary)" />
        <StatCard index={2} label="Open defects per 100 cases" value={cases ? ((openDefects / cases) * 100).toFixed(1) : "–"} icon={Bug} color="var(--danger)" />
        <StatCard index={3} label="Mean time to resolve" value={mttr ?? "–"} unit={mttr != null ? "days" : undefined} icon={Timer} color="var(--warning)" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Execution results</CardTitle>
            <CardDescription>Tests run per day, last {days} days</CardDescription>
            <CardAction><Legend items={[{ label: "Passed", color: "var(--success)" }, { label: "Failed", color: "var(--danger)" }, { label: "Blocked", color: "var(--warning)" }]} /></CardAction>
          </CardHeader>
          <CardContent>
            {executed ? (
              <AreaChart data={trend} xKey="label" height={260} series={[{ key: "passed", label: "Passed", color: "var(--success)" }, { key: "failed", label: "Failed", color: "var(--danger)" }, { key: "blocked", label: "Blocked", color: "var(--warning)" }]} />
            ) : (
              <EmptyState compact icon={PlayCircle} title="No tests run in this period" className="h-64 border-0" />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Quality score</CardTitle>
            <CardDescription>Pass rate 45%, requirement coverage 35%, open criticals 20%</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-5">
            <RadialProgress value={score} size={148} thickness={12} color="var(--primary)" label={<div className="text-center"><div className="font-heading text-[32px] leading-none font-semibold">{score}</div><div className="mt-1 text-caption text-muted-foreground">of 100</div></div>} />
            <div className="grid w-full grid-cols-3 gap-2 text-body-sm">
              {[["Pass rate", executed ? Math.round(passRate) : 0], ["Coverage", coverage], ["Criticals", criticalScore]].map(([k, v]) => (
                <div key={k} className="flex flex-col items-center rounded-md border border-border px-2 py-1.5"><span className="text-caption text-muted-foreground">{k}</span><span className="tabular-nums">{v}</span></div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>Project scorecard</CardTitle><CardDescription>Pass rate and trend over the selected range</CardDescription></CardHeader>
          <CardContent className="overflow-x-auto px-0">
            <table className="w-full min-w-[620px] text-body-sm">
              <thead>
                <tr className="border-b border-border text-left text-caption text-muted-foreground">
                  <th className="px-5 py-2 font-medium">Project</th><th className="px-3 py-2 font-medium">Health</th><th className="px-3 py-2 text-right font-medium">Pass rate</th><th className="px-3 py-2 text-right font-medium">Coverage</th><th className="px-3 py-2 text-right font-medium">Open defects</th><th className="px-5 py-2 font-medium">Daily pass rate</th>
                </tr>
              </thead>
              <tbody>
                {scoped.map((p) => {
                  const t = executionTrend([p], days)
                  const n = t.reduce((a, x) => a + x.passed + x.failed + x.blocked, 0)
                  const rate = n ? Math.round((t.reduce((a, x) => a + x.passed, 0) / n) * 1000) / 10 : 0
                  const health = healthOf(rate, p.coverage, n)
                  const points = t.filter((x) => x.passed + x.failed + x.blocked > 0).map((x) => x.rate)
                  return (
                    <tr key={p.key} className="border-b border-border last:border-0 hover:bg-accent/30">
                      <td className="px-5 py-2.5"><Link href={`/projects/${p.key}`} className="flex items-center gap-2 font-medium hover:underline"><span className="size-2 rounded-full" style={{ background: p.color ?? "var(--primary)" }} />{p.name}</Link></td>
                      <td className="px-3 py-2.5"><HealthBadge health={health} /></td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{n ? `${rate}%` : "–"}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{Math.round(p.coverage)}%</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{p.openDefects}</td>
                      <td className="px-5 py-2.5">{points.length > 1 ? <Sparkline data={points} color={health === "healthy" ? "var(--success)" : health === "at_risk" ? "var(--warning)" : "var(--danger)"} className="w-28" height={22} fill={false} /> : <span className="text-caption text-subtle-foreground">Not enough runs</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Shuffle className="size-4 text-warning" /> Failure hotspots</CardTitle>
            <CardDescription>Cases with the most failed runs, last 90 days</CardDescription>
          </CardHeader>
          <CardContent>
            {failing.length ? (
              <div className="flex flex-col gap-2">
                <HBarList items={failing.map((c) => ({ label: c.key, value: c.failures, color: "var(--danger)" }))} />
                <ul className="flex flex-col gap-1 border-t border-border pt-2">
                  {failing.slice(0, 3).map((c) => <li key={c.key} className="truncate text-caption text-muted-foreground"><Link href={`/test-cases/${c.key}`} className="font-mono hover:underline">{c.key}</Link> {c.title}</li>)}
                </ul>
              </div>
            ) : (
              <EmptyState compact icon={Shuffle} title="No failures recorded" className="border-0" />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
