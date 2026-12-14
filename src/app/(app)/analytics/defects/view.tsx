"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Bug, Timer, RotateCcw, ShieldAlert } from "lucide-react"

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader, StatCard, UserAvatar } from "@/components/patterns/primitives"
import { AnalyticsToolbar } from "@/components/patterns/analytics-toolbar"
import { ChartSkeleton, useSimulatedLoading } from "@/components/patterns/feedback"
import { BarChart, DonutChart, Heatmap, HBarList, Legend } from "@/components/charts/charts"
import { defectTrend, defectSeverity, moduleHeat, defects, userById } from "@/mocks/data"
import { downloadCsv } from "@/lib/download"

const rootCauses = [
  { name: "Logic error", value: 41, color: "var(--chart-1)" },
  { name: "Missing validation", value: 27, color: "var(--chart-2)" },
  { name: "Integration", value: 18, color: "var(--chart-3)" },
  { name: "Config / env", value: 9, color: "var(--chart-4)" },
  { name: "UI regression", value: 5, color: "var(--chart-5)" },
]

export function DefectAnalyticsView() {
  const loading = useSimulatedLoading()
  const [range, setRange] = React.useState("12w")
  const [project, setProject] = React.useState("all")
  const [heatMetric, setHeatMetric] = React.useState<"count" | "density">("count")
  const weeks = range === "4w" ? 4 : range === "8w" ? 8 : 12
  const trend = defectTrend.slice(-weeks)
  const scoped = defects.filter((d) => project === "all" || d.project === project)
  const open = scoped.filter((d) => !["resolved", "closed"].includes(d.status))

  const aging = [
    { label: "Under 3 days", value: open.filter((d) => d.ageDays < 3).length, color: "var(--success)" },
    { label: "3 to 7 days", value: open.filter((d) => d.ageDays >= 3 && d.ageDays < 7).length, color: "var(--info)" },
    { label: "1 to 2 weeks", value: open.filter((d) => d.ageDays >= 7 && d.ageDays < 14).length, color: "var(--warning)" },
    { label: "Over 2 weeks", value: open.filter((d) => d.ageDays >= 14).length, color: "var(--danger)" },
  ]
  const assignees = Object.entries(open.reduce<Record<string, number>>((a, d) => ({ ...a, [d.assignee]: (a[d.assignee] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 5)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Defect analytics"
        description="Where defects come from, how fast they close and which areas keep breaking."
        className="pb-0"
        actions={<AnalyticsToolbar ranges={["4w", "8w", "12w"]} range={range} setRange={setRange} project={project} setProject={setProject} onExport={() => { downloadCsv("defects.csv", [["key", "title", "severity", "status", "module", "age_days"], ...scoped.map((d) => [d.key, d.title, d.severity, d.status, d.module, d.ageDays])]); toast.success("Export started", { description: "defects.csv" }) }} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Open defects" value={open.length} delta={-8.3} invertDelta icon={Bug} color="var(--danger)" series={[40, 38, 36, 35, 33, 31, open.length]} />
        <StatCard index={1} label="Critical open" value={open.filter((d) => d.severity === "critical").length} delta={-2} invertDelta icon={ShieldAlert} color="var(--danger)" />
        <StatCard index={2} label="Mean time to resolve" value="2.4" unit="days" delta={-0.6} invertDelta icon={Timer} color="var(--warning)" series={[3.6, 3.4, 3.1, 3.0, 2.8, 2.6, 2.4]} />
        <StatCard index={3} label="Reopen rate" value="6.1%" delta={1.2} invertDelta icon={RotateCcw} color="var(--info)" series={[4.2, 4.8, 5.1, 5.0, 5.6, 5.9, 6.1]} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Opened vs closed</CardTitle>
            <CardDescription>Per week, last {weeks} weeks</CardDescription>
            <CardAction><Legend items={[{ label: "Opened", color: "var(--danger)" }, { label: "Closed", color: "var(--success)" }]} /></CardAction>
          </CardHeader>
          <CardContent>{loading ? <ChartSkeleton /> : <BarChart data={trend} xKey="label" height={250} series={[{ key: "opened", label: "Opened", color: "var(--danger)" }, { key: "closed", label: "Closed", color: "var(--success)" }]} />}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Open by severity</CardTitle><CardDescription>{defectSeverity.reduce((a, s) => a + s.open, 0)} open across the workspace</CardDescription></CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <DonutChart size={160} thickness={16} centerValue={defectSeverity.reduce((a, s) => a + s.open, 0)} centerLabel="open" data={defectSeverity.map((s) => ({ name: s.severity, value: s.open, color: s.color }))} />
            <Legend items={defectSeverity.map((s) => ({ label: s.severity, color: s.color, value: s.open }))} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle>Module heatmap</CardTitle>
            <CardDescription>{heatMetric === "count" ? "Open defects by module and severity" : "Defects per 1,000 lines changed"}</CardDescription>
            <CardAction>
              <Tabs value={heatMetric} onValueChange={(v) => setHeatMetric(v as "count" | "density")}>
                <TabsList><TabsTrigger value="count">Count</TabsTrigger><TabsTrigger value="density">Density</TabsTrigger></TabsList>
              </Tabs>
            </CardAction>
          </CardHeader>
          <CardContent>
            {heatMetric === "count" ? (
              <Heatmap color="var(--danger)" rows={moduleHeat.map((m) => m.module)} cols={["Critical", "Major", "Minor"]} value={(r, c) => { const m = moduleHeat.find((x) => x.module === r)!; return c === "Critical" ? m.critical : c === "Major" ? m.major : m.minor }} />
            ) : (
              <HBarList items={[...moduleHeat].sort((a, b) => b.density - a.density).map((m) => ({ label: m.module, value: m.density, color: m.density > 1.8 ? "var(--danger)" : m.density > 1 ? "var(--warning)" : "var(--info)" }))} format={(v) => v.toFixed(1)} />
            )}
          </CardContent>
        </Card>
        <div className="flex flex-col gap-4 xl:col-span-2">
          <Card>
            <CardHeader><CardTitle>Root cause</CardTitle><CardDescription>Resolved defects, last {weeks} weeks</CardDescription></CardHeader>
            <CardContent><HBarList items={rootCauses.map((r) => ({ label: r.name, value: r.value, color: r.color }))} format={(v) => `${v}%`} max={50} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Aging</CardTitle><CardDescription>How long open defects have waited</CardDescription></CardHeader>
            <CardContent><HBarList items={aging} /></CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Open defects by assignee</CardTitle><CardDescription>Spot overloaded owners before the release</CardDescription></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {assignees.map(([id, n]) => {
            const u = userById(id)
            return (
              <Link key={id} href="/defects" className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-border-strong">
                <UserAvatar user={u} size="md" />
                <div className="min-w-0"><div className="truncate text-body-sm font-medium">{u.name}</div><div className="text-caption text-muted-foreground tabular-nums">{n} open</div></div>
              </Link>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
