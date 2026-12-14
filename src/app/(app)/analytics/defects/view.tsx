"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Bug, Timer, CircleDot, ShieldAlert } from "lucide-react"

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeader, StatCard, UserAvatar } from "@/components/patterns/primitives"
import { AnalyticsToolbar } from "@/components/patterns/analytics-toolbar"
import { EmptyState } from "@/components/patterns/feedback"
import { BarChart, DonutChart, Heatmap, HBarList, Legend } from "@/components/charts/charts"
import { usePeople } from "@/components/shell/workspace"
import { downloadCsv } from "@/lib/download"
import type { AnalyticsData } from "../_lib/load"
import { dayLabel, mttrDays, scope } from "../_lib/agg"

type D = { key: string; project: string; title: string; severity: string; status: string; module: string; assignee: string; ageDays: number }

const CLOSED = ["verified", "closed", "wont_fix", "duplicate"]
const severities = [
  { id: "blocker", label: "Blocker", color: "var(--chart-5)" },
  { id: "critical", label: "Critical", color: "var(--danger)" },
  { id: "major", label: "Major", color: "var(--warning)" },
  { id: "minor", label: "Minor", color: "var(--info)" },
  { id: "trivial", label: "Trivial", color: "var(--border-strong)" },
]
const statusLabel = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())

export function DefectAnalyticsView({ data, defects }: { data: AnalyticsData; defects: D[] }) {
  const person = usePeople()
  const [range, setRange] = React.useState("12w")
  const [project, setProject] = React.useState("all")
  const weeks = Number(range.replace("w", ""))
  const scopedProjects = scope(data, project)
  const scoped = defects.filter((d) => project === "all" || d.project === project)
  const open = scoped.filter((d) => !CLOSED.includes(d.status) && d.status !== "resolved")

  // Weekly opened vs closed, from the daily trend.
  const trend = React.useMemo(() => {
    const days = new Map<string, { opened: number; closed: number }>()
    for (const p of scopedProjects)
      for (const t of p.analytics.defectTrend) {
        const r = days.get(t.day) ?? { opened: 0, closed: 0 }
        r.opened += t.opened
        r.closed += t.closed
        days.set(t.day, r)
      }
    const sorted = [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-weeks * 7)
    const out: { label: string; opened: number; closed: number }[] = []
    for (let i = 0; i < sorted.length; i += 7) {
      const chunk = sorted.slice(i, i + 7)
      out.push({ label: dayLabel(chunk[0][0]), opened: chunk.reduce((a, [, v]) => a + v.opened, 0), closed: chunk.reduce((a, [, v]) => a + v.closed, 0) })
    }
    return out
  }, [scopedProjects, weeks])
  const openedInRange = trend.reduce((a, t) => a + t.opened, 0)
  const closedInRange = trend.reduce((a, t) => a + t.closed, 0)
  const mttr = mttrDays(scopedProjects)

  const bySeverity = severities.map((s) => ({ ...s, value: open.filter((d) => d.severity === s.id).length })).filter((s) => s.value > 0)
  const modules = Object.entries(open.reduce<Record<string, number>>((a, d) => ({ ...a, [d.module || "Unassigned"]: (a[d.module || "Unassigned"] ?? 0) + 1 }), {}))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([m]) => m)
  const byStatus = Object.entries(scoped.reduce<Record<string, number>>((a, d) => ({ ...a, [d.status]: (a[d.status] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1])
  const aging = [
    { label: "Under 3 days", value: open.filter((d) => d.ageDays < 3).length, color: "var(--success)" },
    { label: "3 to 7 days", value: open.filter((d) => d.ageDays >= 3 && d.ageDays < 7).length, color: "var(--info)" },
    { label: "1 to 2 weeks", value: open.filter((d) => d.ageDays >= 7 && d.ageDays < 14).length, color: "var(--warning)" },
    { label: "Over 2 weeks", value: open.filter((d) => d.ageDays >= 14).length, color: "var(--danger)" },
  ]
  const assignees = Object.entries(open.reduce<Record<string, number>>((a, d) => (d.assignee ? { ...a, [d.assignee]: (a[d.assignee] ?? 0) + 1 } : a), {})).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const unassigned = open.filter((d) => !d.assignee).length

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Defect analytics"
        description="Where defects come from, how fast they close and which areas keep breaking."
        className="pb-0"
        actions={<AnalyticsToolbar ranges={["4w", "8w", "12w"]} range={range} setRange={setRange} project={project} setProject={setProject} onExport={() => { downloadCsv("defects.csv", [["key", "title", "severity", "status", "module", "age_days"], ...scoped.map((d) => [d.key, d.title, d.severity, d.status, d.module, d.ageDays])]); toast.success("Export started", { description: "defects.csv" }) }} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Open defects" value={open.length} icon={Bug} color="var(--danger)" />
        <StatCard index={1} label="Blocker or critical" value={open.filter((d) => d.severity === "critical" || d.severity === "blocker").length} icon={ShieldAlert} color="var(--danger)" />
        <StatCard index={2} label="Mean time to resolve" value={mttr ?? "–"} unit={mttr != null ? "days" : undefined} icon={Timer} color="var(--warning)" />
        <StatCard index={3} label={`Opened in ${weeks} weeks`} value={openedInRange} unit={`${closedInRange} closed`} icon={CircleDot} color="var(--info)" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Opened vs closed</CardTitle>
            <CardDescription>Per week, last {weeks} weeks</CardDescription>
            <CardAction><Legend items={[{ label: "Opened", color: "var(--danger)" }, { label: "Closed", color: "var(--success)" }]} /></CardAction>
          </CardHeader>
          <CardContent><BarChart data={trend} xKey="label" height={250} series={[{ key: "opened", label: "Opened", color: "var(--danger)" }, { key: "closed", label: "Closed", color: "var(--success)" }]} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Open by severity</CardTitle><CardDescription>{open.length} open {project === "all" ? "across the workspace" : `in ${project}`}</CardDescription></CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            {bySeverity.length ? (
              <>
                <DonutChart size={160} thickness={16} centerValue={open.length} centerLabel="open" data={bySeverity.map((s) => ({ name: s.label, value: s.value, color: s.color }))} />
                <Legend items={bySeverity.map((s) => ({ label: s.label, color: s.color, value: s.value }))} />
              </>
            ) : (
              <EmptyState compact icon={Bug} title="No open defects" className="border-0" />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle>Module heatmap</CardTitle>
            <CardDescription>Open defects by module and severity</CardDescription>
          </CardHeader>
          <CardContent>
            {modules.length ? (
              <Heatmap color="var(--danger)" rows={modules} cols={["Blocker", "Critical", "Major", "Minor", "Trivial"]} value={(m, c) => open.filter((d) => (d.module || "Unassigned") === m && d.severity === c.toLowerCase()).length} />
            ) : (
              <EmptyState compact icon={Bug} title="No open defects" className="border-0" />
            )}
          </CardContent>
        </Card>
        <div className="flex flex-col gap-4 xl:col-span-2">
          <Card>
            <CardHeader><CardTitle>By status</CardTitle><CardDescription>All defects in scope</CardDescription></CardHeader>
            <CardContent><HBarList items={byStatus.map(([s, n]) => ({ label: statusLabel(s), value: n, color: CLOSED.includes(s) ? "var(--success)" : "var(--info)" }))} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Aging</CardTitle><CardDescription>How long open defects have waited</CardDescription></CardHeader>
            <CardContent><HBarList items={aging} /></CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Open defects by assignee</CardTitle>
          <CardDescription>Spot overloaded owners before the release{unassigned ? `. ${unassigned} open defect${unassigned > 1 ? "s are" : " is"} unassigned.` : ""}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {assignees.map(([id, n]) => {
            const u = person(id)
            return (
              <Link key={id} href="/defects" className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:border-border-strong">
                <UserAvatar user={u} size="md" />
                <div className="min-w-0"><div className="truncate text-body-sm font-medium">{u.name}</div><div className="text-caption text-muted-foreground tabular-nums">{n} open</div></div>
              </Link>
            )
          })}
          {!assignees.length && <p className="text-body-sm text-muted-foreground">No assigned open defects.</p>}
        </CardContent>
      </Card>
    </div>
  )
}
