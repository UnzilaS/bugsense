"use client"

import * as React from "react"
import Link from "next/link"
import { AlertTriangle, Bug, Gauge } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { EntityKey } from "@/components/patterns/status"
import type { GenerationDetail } from "../_data/details"

export type GenerationRow = {
  id: string
  project: string
  kind: string
  status: string
  title: string
  requirement: string | null
  produced: number
  accepted: number
  model: string | null
  confidence: number | null
  pinned: boolean
  saved: boolean
  tags: string[]
  error: string | null
  by: string
  at: string
}

export const aiKindLabel: Record<string, string> = {
  test_cases: "Test cases",
  edge_cases: "Edge cases",
  defect_draft: "Defect report",
  regression_selection: "Regression scope",
  requirement_review: "Requirement review",
  risk_analysis: "Release risk",
}

export const aiStatusMeta: Record<string, { label: string; variant: "success" | "info" | "default" | "danger" | "neutral" }> = {
  pending: { label: "Queued", variant: "neutral" },
  running: { label: "Running", variant: "default" },
  completed: { label: "Completed", variant: "success" },
  partially_accepted: { label: "Partly accepted", variant: "info" },
  failed: { label: "Failed", variant: "danger" },
}

export const isDraftKind = (kind: string) => kind === "test_cases" || kind === "edge_cases"
export const isWaiting = (status: string) => status === "pending" || status === "running"

export function studioHref(g: { id: string; project: string }) {
  return `/ai/studio?project=${g.project}&gen=${g.id}`
}

/** A short text version of any generation's output, for copying and for cards. */
export function outputSummary(g: Pick<GenerationDetail, "kind" | "output">): string[] {
  const o = (g.output ?? {}) as Record<string, unknown>
  const kind = g.kind.toLowerCase()
  if (isDraftKind(kind)) return ((o.items as { title: string }[]) ?? []).map((i) => i.title)
  if (kind === "regression_selection") return ((o.cases as { key: string; reason?: string }[]) ?? []).map((c) => `${c.key}${c.reason ? `: ${c.reason}` : ""}`)
  if (kind === "requirement_review") return (o.issues as string[]) ?? []
  if (kind === "risk_analysis") return ((o.risks as { area: string; level: string }[]) ?? []).map((r) => `${r.area} (${r.level} risk)`)
  if (kind === "defect_draft") return [String(o.title ?? ""), ...((o.steps as string[]) ?? []).map((s, i) => `${i + 1}. ${s}`)].filter(Boolean)
  return []
}

const levelVariant: Record<string, "danger" | "warning" | "info"> = { high: "danger", medium: "warning", low: "info" }

/** Renders the output of the non-draft kinds. Draft test cases have their own review list. */
export function GenerationOutput({ g }: { g: Pick<GenerationDetail, "kind" | "output" | "project"> }) {
  const o = (g.output ?? {}) as Record<string, unknown>
  const kind = g.kind.toLowerCase()

  if (kind === "regression_selection") {
    const cases = (o.cases as { key: string; riskScore?: number; reason?: string }[]) ?? []
    return (
      <div className="flex flex-col gap-2">
        {typeof o.estimatedDuration === "string" && <p className="text-caption text-muted-foreground">Estimated run time {o.estimatedDuration}</p>}
        <ol className="overflow-hidden rounded-lg border border-border">
          {cases.map((c) => (
            <li key={c.key} className="flex items-center gap-3 border-b border-border px-3 py-2 text-body-sm last:border-0">
              <Link href={`/test-cases/${c.key}`} className="hover:underline"><EntityKey>{c.key}</EntityKey></Link>
              <span className="flex-1 truncate text-muted-foreground">{c.reason}</span>
              {c.riskScore != null && <span className="font-mono text-caption tabular-nums">{Math.round(c.riskScore * 100)}</span>}
            </li>
          ))}
        </ol>
      </div>
    )
  }
  if (kind === "requirement_review") {
    const issues = (o.issues as string[]) ?? []
    return (
      <div className="flex flex-col gap-2">
        {typeof o.score === "number" && (
          <div className="flex items-center gap-2 text-body-sm"><Gauge className="size-4 text-primary" /> Quality score <span className="font-medium tabular-nums">{o.score}/100</span></div>
        )}
        <ul className="flex flex-col gap-1.5">
          {issues.map((t, i) => (
            <li key={i} className="flex items-start gap-2 rounded-md border border-border p-2 text-body-sm"><AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" /> {t}</li>
          ))}
        </ul>
      </div>
    )
  }
  if (kind === "risk_analysis") {
    const risks = (o.risks as { area: string; level: string }[]) ?? []
    return (
      <ul className="flex flex-col gap-1.5">
        {risks.map((r, i) => (
          <li key={i} className="flex items-center gap-2 rounded-md border border-border p-2 text-body-sm">
            <span className="flex-1">{r.area}</span>
            <Badge variant={levelVariant[r.level] ?? "neutral"} className="capitalize">{r.level}</Badge>
          </li>
        ))}
      </ul>
    )
  }
  if (kind === "defect_draft") {
    const steps = (o.steps as string[]) ?? []
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
        <div className="flex items-center gap-2 text-body-sm font-medium"><Bug className="size-4 text-danger" /> {String(o.title ?? "Untitled defect")}</div>
        {typeof o.severity === "string" && <Badge variant="neutral" className="w-fit capitalize">{o.severity.toLowerCase()}</Badge>}
        <ol className="list-decimal pl-5 text-body-sm text-muted-foreground">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </div>
    )
  }
  const lines = outputSummary(g)
  if (lines.length) return <ol className={cn("flex flex-col gap-1.5")}>{lines.map((l, i) => <li key={i} className="rounded-md border border-border p-2 text-body-sm">{l}</li>)}</ol>
  return <p className="text-body-sm text-muted-foreground">No output yet.</p>
}
