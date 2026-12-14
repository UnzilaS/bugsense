"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Target, Bot, FileWarning, Layers, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeader, StatCard } from "@/components/patterns/primitives"
import { AnalyticsToolbar } from "@/components/patterns/analytics-toolbar"
import { ChartSkeleton, useSimulatedLoading } from "@/components/patterns/feedback"
import { EntityKey, PriorityLabel } from "@/components/patterns/status"
import { BarChart, DonutChart, Heatmap, Legend } from "@/components/charts/charts"
import { projects, requirements, testCases } from "@/mocks/data"
import { downloadCsv } from "@/lib/download"

const caseTypes = ["functional", "negative", "boundary", "security", "performance", "accessibility"] as const

export function CoverageAnalyticsView() {
  const router = useRouter()
  const loading = useSimulatedLoading()
  const [range, setRange] = React.useState("30d")
  const [project, setProject] = React.useState("all")
  const [generating, setGenerating] = React.useState<string[]>([])

  const reqs = requirements.filter((r) => project === "all" || r.project === project)
  const full = reqs.filter((r) => r.coverage === 100).length
  const partial = reqs.filter((r) => r.coverage > 0 && r.coverage < 100).length
  const none = reqs.filter((r) => r.coverage === 0).length
  const cases = testCases.filter((c) => project === "all" || c.project === project)
  const automated = cases.filter((c) => c.automation === "automated").length
  const toAutomate = cases.filter((c) => c.automation === "to_automate").length

  const byProject = projects.filter((p) => project === "all" || p.key === project).map((p) => {
    const r = requirements.filter((x) => x.project === p.key)
    return { name: p.key, full: r.filter((x) => x.coverage === 100).length, partial: r.filter((x) => x.coverage > 0 && x.coverage < 100).length, none: r.filter((x) => x.coverage === 0).length }
  })
  const modules = Array.from(new Set(cases.map((c) => c.module))).slice(0, 8)
  const gaps = reqs.filter((r) => r.coverage < 60).sort((a, b) => a.coverage - b.coverage)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Coverage analytics"
        description="Which requirements are tested, how deeply, and how much of it is automated."
        className="pb-0"
        actions={<AnalyticsToolbar range={range} setRange={setRange} project={project} setProject={setProject} onExport={() => { downloadCsv("coverage.csv", [["requirement", "title", "coverage", "linked_cases"], ...reqs.map((r) => [r.key, r.title, r.coverage, r.linkedCases])]); toast.success("Export started", { description: "coverage.csv" }) }} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Requirement coverage" value={`${Math.round(reqs.reduce((a, r) => a + r.coverage, 0) / (reqs.length || 1))}%`} delta={4} icon={Target} color="var(--info)" series={[70, 71, 73, 74, 75, 77, 78]} />
        <StatCard index={1} label="Fully covered" value={full} unit={`of ${reqs.length}`} icon={Layers} color="var(--success)" />
        <StatCard index={2} label="No tests yet" value={none} icon={FileWarning} color="var(--danger)" />
        <StatCard index={3} label="Automated" value={`${Math.round((automated / (cases.length || 1)) * 100)}%`} delta={6} icon={Bot} color="var(--primary)" series={[28, 30, 31, 33, 35, 36, 38]} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Requirements by coverage</CardTitle>
            <CardDescription>Count of requirements per project</CardDescription>
            <CardAction><Legend items={[{ label: "Full", color: "var(--success)" }, { label: "Partial", color: "var(--info)" }, { label: "None", color: "var(--danger)" }]} /></CardAction>
          </CardHeader>
          <CardContent>{loading ? <ChartSkeleton /> : <BarChart data={byProject} xKey="name" stacked height={240} series={[{ key: "full", label: "Full", color: "var(--success)" }, { key: "partial", label: "Partial", color: "var(--info)" }, { key: "none", label: "None", color: "var(--danger)" }]} />}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Automation</CardTitle><CardDescription>{cases.length} test cases</CardDescription></CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <DonutChart size={160} thickness={16} centerValue={`${Math.round((automated / (cases.length || 1)) * 100)}%`} centerLabel="automated" data={[{ name: "Automated", value: automated, color: "var(--primary)" }, { name: "To automate", value: toAutomate, color: "var(--info)" }, { name: "Manual", value: cases.length - automated - toAutomate, color: "var(--border-strong)" }]} />
            <Legend items={[{ label: "Automated", color: "var(--primary)", value: automated }, { label: "To automate", color: "var(--info)", value: toAutomate }, { label: "Manual", color: "var(--border-strong)", value: cases.length - automated - toAutomate }]} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle>Test depth by module</CardTitle>
            <CardDescription>Number of cases per module and test type. Empty cells are blind spots.</CardDescription>
          </CardHeader>
          <CardContent>
            <Heatmap rows={modules} cols={caseTypes.map((t) => t[0].toUpperCase() + t.slice(1))} value={(m, t) => cases.filter((c) => c.module === m && c.type === t.toLowerCase()).length * 3 + ((m.length + t.length) % 3)} />
          </CardContent>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Coverage gaps</CardTitle>
            <CardDescription>Requirements under 60% coverage</CardDescription>
            <CardAction><Badge variant="danger">{gaps.length}</Badge></CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {gaps.slice(0, 6).map((r) => (
              <div key={r.key} className="flex items-center gap-3 rounded-lg border border-border p-2.5">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Link href={`/requirements?open=${r.key}`} className="truncate text-body-sm font-medium hover:underline">{r.title}</Link>
                  <div className="flex items-center gap-2 text-caption text-muted-foreground"><EntityKey className="text-caption">{r.key}</EntityKey><PriorityLabel priority={r.priority} /><span className="tabular-nums">{r.coverage}%</span></div>
                </div>
                <Button
                  size="xs"
                  variant="soft"
                  loading={generating.includes(r.key)}
                  onClick={() => {
                    setGenerating((g) => [...g, r.key])
                    setTimeout(() => { setGenerating((g) => g.filter((k) => k !== r.key)); toast.success(`9 draft cases generated for ${r.key}`, { action: { label: "Review", onClick: () => router.push("/ai/history") } }) }, 1500)
                  }}
                >
                  <Sparkles /> Generate
                </Button>
              </div>
            ))}
            {!gaps.length && <div className="rounded-lg border border-dashed border-border p-6 text-center text-body-sm text-muted-foreground">No gaps. Every requirement is at least 60% covered.</div>}
          </CardContent>
        </Card>
      </div>
      <p className="text-caption text-subtle-foreground">Showing the last {range}. {partial} requirements are partly covered.</p>
    </div>
  )
}
