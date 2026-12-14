"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Gauge, ShieldCheck, Bug, Timer, Shuffle, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AnalyticsToolbar } from "@/components/patterns/analytics-toolbar"
import { PageHeader, StatCard, Sparkline } from "@/components/patterns/primitives"
import { ChartSkeleton, useSimulatedLoading } from "@/components/patterns/feedback"
import { HealthBadge } from "@/components/patterns/status"
import { AreaChart, HBarList, Legend, RadialProgress } from "@/components/charts/charts"
import { executionTrend, projects, moduleHeat, kpis } from "@/mocks/data"
import { downloadCsv } from "@/lib/download"

export function QualityAnalyticsView() {
  const loading = useSimulatedLoading()
  const [range, setRange] = React.useState("30d")
  const [project, setProject] = React.useState("all")
  const days = Number(range.replace("d", ""))
  const scale = project === "all" ? 1 : 0.22 + (project.charCodeAt(0) % 5) * 0.04
  const trend = executionTrend.slice(-days).map((d) => ({ ...d, passed: Math.round(d.passed * scale), failed: Math.round(d.failed * scale), blocked: Math.round(d.blocked * scale), rate: Math.round((d.passed / (d.passed + d.failed + d.blocked)) * 1000) / 10 }))
  const rows = projects.filter((p) => project === "all" || p.key === project)

  const exportCsv = () => {
    downloadCsv(`quality-${range}.csv`, [["date", "passed", "failed", "blocked", "pass_rate"], ...trend.map((d) => [d.date, d.passed, d.failed, d.blocked, d.rate])])
    toast.success("Export started", { description: `quality-${range}.csv` })
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Quality analytics" description="How healthy each product is, where quality is slipping and what changed." className="pb-0" actions={<AnalyticsToolbar range={range} setRange={setRange} project={project} setProject={setProject} onExport={exportCsv} />} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Pass rate" value={`${kpis.passRate.value}%`} delta={kpis.passRate.delta} series={kpis.passRate.series} icon={Gauge} color="var(--success)" />
        <StatCard index={1} label="Defect escape rate" value="3.2%" delta={-0.9} invertDelta series={[5.1, 4.8, 4.4, 4.1, 3.9, 3.5, 3.2]} icon={ShieldCheck} color="var(--info)" />
        <StatCard index={2} label="Defects per 100 cases" value="4.7" delta={-6} invertDelta series={[6, 5.8, 5.6, 5.1, 5, 4.9, 4.7]} icon={Bug} color="var(--danger)" />
        <StatCard index={3} label="Mean time to resolve" value={kpis.mttr.value} unit="days" delta={kpis.mttr.delta} invertDelta series={kpis.mttr.series} icon={Timer} color="var(--warning)" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Execution results</CardTitle>
            <CardDescription>Runs per day, last {days} days</CardDescription>
            <CardAction><Legend items={[{ label: "Passed", color: "var(--success)" }, { label: "Failed", color: "var(--danger)" }, { label: "Blocked", color: "var(--warning)" }]} /></CardAction>
          </CardHeader>
          <CardContent>
            {loading ? <ChartSkeleton /> : <AreaChart data={trend} xKey="label" height={260} series={[{ key: "passed", label: "Passed", color: "var(--success)" }, { key: "failed", label: "Failed", color: "var(--danger)" }, { key: "blocked", label: "Blocked", color: "var(--warning)" }]} />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Quality score</CardTitle>
            <CardDescription>Weighted from pass rate, coverage, escapes and open criticals</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-5">
            <RadialProgress value={86} size={148} thickness={12} color="var(--primary)" label={<div className="text-center"><div className="font-heading text-[32px] leading-none font-semibold">86</div><div className="mt-1 text-caption text-muted-foreground">of 100</div></div>} />
            <div className="grid w-full grid-cols-2 gap-2 text-body-sm">
              {[["Pass rate", 91], ["Coverage", 78], ["Escapes", 88], ["Criticals", 84]].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between rounded-md border border-border px-2.5 py-1.5"><span className="text-muted-foreground">{k}</span><span className="tabular-nums">{v}</span></div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>Project scorecard</CardTitle><CardDescription>Click a project to open it</CardDescription></CardHeader>
          <CardContent className="overflow-x-auto px-0">
            <table className="w-full min-w-[620px] text-body-sm">
              <thead>
                <tr className="border-b border-border text-left text-caption text-muted-foreground">
                  <th className="px-5 py-2 font-medium">Project</th><th className="px-3 py-2 font-medium">Health</th><th className="px-3 py-2 text-right font-medium">Pass rate</th><th className="px-3 py-2 text-right font-medium">Coverage</th><th className="px-3 py-2 text-right font-medium">Open defects</th><th className="px-5 py-2 font-medium">14-day trend</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p, i) => (
                  <tr key={p.key} className="border-b border-border last:border-0 hover:bg-accent/30">
                    <td className="px-5 py-2.5"><Link href={`/projects/${p.key}`} className="flex items-center gap-2 font-medium hover:underline"><span className="size-2 rounded-full" style={{ background: p.color }} />{p.name}</Link></td>
                    <td className="px-3 py-2.5"><HealthBadge health={p.health} /></td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{p.passRate}%</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{p.coverage}%</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{p.openDefects}</td>
                    <td className="px-5 py-2.5"><Sparkline data={executionTrend.slice(-14).map((d, j) => d.passed / (d.passed + d.failed) * 100 - (i * 2) + ((j * (i + 3)) % 5))} color={p.health === "healthy" ? "var(--success)" : p.health === "at_risk" ? "var(--warning)" : "var(--danger)"} className="w-28" height={22} fill={false} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Shuffle className="size-4 text-warning" /> Failure hotspots</CardTitle>
            <CardDescription>Failed runs by module, last {days} days</CardDescription>
          </CardHeader>
          <CardContent>
            <HBarList items={moduleHeat.map((m) => ({ label: m.module, value: Math.round((m.major + m.critical * 3 + m.minor / 2) * days / 30 * 2), color: m.critical > 1 ? "var(--danger)" : "var(--warning)" })).sort((a, b) => b.value - a.value).slice(0, 6)} />
          </CardContent>
        </Card>
      </div>

      <Card className="border-primary/25 bg-primary/[0.04]">
        <CardContent className="flex flex-col gap-3 py-1 md:flex-row md:items-center">
          <Sparkles className="size-5 shrink-0 text-primary" />
          <p className="flex-1 text-body-sm"><span className="font-medium">Public API v3 is trending down for 6 days.</span> <span className="text-muted-foreground">Most new failures are in cursor pagination after the 3.0-beta.4 deploy. Running the API contract suite on every merge would have caught 4 of the 5.</span></p>
          <Button size="sm" variant="soft" asChild><Link href="/regression">Review suite</Link></Button>
        </CardContent>
      </Card>
    </div>
  )
}
