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
import { EmptyState } from "@/components/patterns/feedback"
import { EntityKey, PriorityLabel, type PriorityKey } from "@/components/patterns/status"
import { BarChart, DonutChart, Heatmap, Legend } from "@/components/charts/charts"
import { useWorkspace } from "@/components/shell/workspace"
import { call } from "@/lib/action-client"
import { downloadCsv } from "@/lib/download"
import { requestGenerationAction } from "@/modules/ai/actions"

const caseTypes = ["functional", "negative", "boundary", "security", "performance", "accessibility", "usability"] as const

type Req = { key: string; project: string; title: string; priority: string; coverage: number; linkedCases: number; status: string }
type Case = { project: string; module: string; type: string; automation: string }

export function CoverageAnalyticsView({ requirements, cases: allCases }: { requirements: Req[]; cases: Case[] }) {
  const router = useRouter()
  const { projects } = useWorkspace()
  const [project, setProject] = React.useState("all")
  const [generating, setGenerating] = React.useState<string[]>([])

  const reqs = requirements.filter((r) => project === "all" || r.project === project)
  const full = reqs.filter((r) => r.coverage >= 100).length
  const partial = reqs.filter((r) => r.coverage > 0 && r.coverage < 100).length
  const none = reqs.filter((r) => r.coverage === 0).length
  const cases = allCases.filter((c) => project === "all" || c.project === project)
  const automated = cases.filter((c) => c.automation === "automated").length
  const toAutomate = cases.filter((c) => c.automation === "to_automate").length
  const avgCoverage = reqs.length ? Math.round(reqs.reduce((a, r) => a + r.coverage, 0) / reqs.length) : 0

  const byProject = projects
    .filter((p) => project === "all" || p.key === project)
    .map((p) => {
      const r = requirements.filter((x) => x.project === p.key)
      return { name: p.key, full: r.filter((x) => x.coverage >= 100).length, partial: r.filter((x) => x.coverage > 0 && x.coverage < 100).length, none: r.filter((x) => x.coverage === 0).length }
    })
    .filter((p) => p.full + p.partial + p.none > 0)
  const moduleCounts = cases.reduce<Record<string, number>>((a, c) => ({ ...a, [c.module || "Unassigned"]: (a[c.module || "Unassigned"] ?? 0) + 1 }), {})
  const modules = Object.entries(moduleCounts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([m]) => m)
  const gaps = reqs.filter((r) => r.coverage < 60 && r.status !== "draft").sort((a, b) => a.coverage - b.coverage)

  const generate = async (r: Req) => {
    setGenerating((g) => [...g, r.key])
    const res = await call(requestGenerationAction({ projectKey: r.project, kind: "TEST_CASES", requirementKey: r.key }))
    setGenerating((g) => g.filter((k) => k !== r.key))
    if (res) toast.success(`Test cases requested for ${r.key}`, { description: "Review the drafts in the studio when they land.", action: { label: "Open studio", onClick: () => router.push(`/ai/studio?project=${r.project}&gen=${(res as { id: string }).id}`) } })
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Coverage analytics"
        description="Which requirements are tested, how deeply, and how much of it is automated."
        className="pb-0"
        actions={<AnalyticsToolbar ranges={[]} range="" setRange={() => {}} project={project} setProject={setProject} onExport={() => { downloadCsv("coverage.csv", [["requirement", "title", "status", "coverage", "linked_cases"], ...reqs.map((r) => [r.key, r.title, r.status, r.coverage, r.linkedCases])]); toast.success("Export started", { description: "coverage.csv" }) }} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Requirement coverage" value={`${avgCoverage}%`} icon={Target} color="var(--info)" />
        <StatCard index={1} label="Fully covered" value={full} unit={`of ${reqs.length}`} icon={Layers} color="var(--success)" />
        <StatCard index={2} label="No tests yet" value={none} icon={FileWarning} color="var(--danger)" />
        <StatCard index={3} label="Automated" value={cases.length ? `${Math.round((automated / cases.length) * 100)}%` : "–"} icon={Bot} color="var(--primary)" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Requirements by coverage</CardTitle>
            <CardDescription>Count of requirements per project. {partial} partly covered.</CardDescription>
            <CardAction><Legend items={[{ label: "Full", color: "var(--success)" }, { label: "Partial", color: "var(--info)" }, { label: "None", color: "var(--danger)" }]} /></CardAction>
          </CardHeader>
          <CardContent>
            {byProject.length ? <BarChart data={byProject} xKey="name" stacked height={240} series={[{ key: "full", label: "Full", color: "var(--success)" }, { key: "partial", label: "Partial", color: "var(--info)" }, { key: "none", label: "None", color: "var(--danger)" }]} /> : <EmptyState compact icon={Target} title="No requirements yet" className="h-60 border-0" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Automation</CardTitle><CardDescription>{cases.length} active test cases</CardDescription></CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <DonutChart size={160} thickness={16} centerValue={cases.length ? `${Math.round((automated / cases.length) * 100)}%` : "–"} centerLabel="automated" data={[{ name: "Automated", value: automated, color: "var(--primary)" }, { name: "To automate", value: toAutomate, color: "var(--info)" }, { name: "Manual", value: cases.length - automated - toAutomate, color: "var(--border-strong)" }]} />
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
            {modules.length ? <Heatmap rows={modules} cols={caseTypes.map((t) => t[0].toUpperCase() + t.slice(1))} value={(m, t) => cases.filter((c) => (c.module || "Unassigned") === m && c.type === t.toLowerCase()).length} /> : <EmptyState compact icon={Layers} title="No test cases yet" className="border-0" />}
          </CardContent>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Coverage gaps</CardTitle>
            <CardDescription>Requirements under 60% coverage, drafts excluded</CardDescription>
            <CardAction><Badge variant={gaps.length ? "danger" : "success"}>{gaps.length}</Badge></CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {gaps.slice(0, 6).map((r) => (
              <div key={r.key} className="flex items-center gap-3 rounded-lg border border-border p-2.5">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Link href={`/requirements?open=${r.key}`} className="truncate text-body-sm font-medium hover:underline">{r.title}</Link>
                  <div className="flex items-center gap-2 text-caption text-muted-foreground"><EntityKey className="text-caption">{r.key}</EntityKey><PriorityLabel priority={r.priority as PriorityKey} /><span className="tabular-nums">{Math.round(r.coverage)}%</span></div>
                </div>
                <Button size="xs" variant="soft" loading={generating.includes(r.key)} onClick={() => generate(r)}>
                  <Sparkles /> Generate
                </Button>
              </div>
            ))}
            {gaps.length > 6 && <Link href="/requirements" className="px-1 text-caption text-muted-foreground hover:underline">and {gaps.length - 6} more in Requirements</Link>}
            {!gaps.length && <div className="rounded-lg border border-dashed border-border p-6 text-center text-body-sm text-muted-foreground">No gaps. Every requirement is at least 60% covered.</div>}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
