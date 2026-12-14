import * as React from "react"
import {
  CheckCircle2,
  XCircle,
  Ban,
  CircleDashed,
  SkipForward,
  Loader2,
  SignalHigh,
  SignalMedium,
  SignalLow,
  AlertOctagon,
  Bot,
  Hand,
  Wand2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

type Tone = "success" | "danger" | "warning" | "info" | "neutral" | "default"

const toneDot: Record<Tone, string> = {
  success: "bg-success",
  danger: "bg-danger",
  warning: "bg-warning",
  info: "bg-info",
  neutral: "bg-subtle-foreground",
  default: "bg-primary",
}

/** Small round status indicator. `pulse` for live/running states. */
export function StatusDot({ tone = "neutral", pulse = false, className }: { tone?: Tone; pulse?: boolean; className?: string }) {
  return (
    <span className={cn("relative inline-flex size-2 shrink-0", className)} aria-hidden>
      {pulse && <span className={cn("absolute inset-0 animate-ping rounded-full opacity-60", toneDot[tone])} />}
      <span className={cn("relative inline-flex size-2 rounded-full", toneDot[tone])} />
    </span>
  )
}

// ---------------------------------------------------------------- run status
const runMap = {
  passed: { label: "Passed", tone: "success", icon: CheckCircle2 },
  failed: { label: "Failed", tone: "danger", icon: XCircle },
  blocked: { label: "Blocked", tone: "warning", icon: Ban },
  skipped: { label: "Skipped", tone: "neutral", icon: SkipForward },
  untested: { label: "Untested", tone: "neutral", icon: CircleDashed },
  in_progress: { label: "In progress", tone: "info", icon: Loader2 },
} as const

export type RunStatusKey = keyof typeof runMap

export function RunStatusBadge({ status, className }: { status: RunStatusKey; className?: string }) {
  const s = runMap[status]
  const Icon = s.icon
  return (
    <Badge variant={s.tone} className={className}>
      <Icon className={cn(status === "in_progress" && "animate-spin")} aria-hidden />
      {s.label}
    </Badge>
  )
}
export const runStatusMeta = runMap

// ---------------------------------------------------------------- defect status
const defectMap = {
  new: { label: "New", tone: "info" },
  triaged: { label: "Triaged", tone: "default" },
  in_progress: { label: "In progress", tone: "warning" },
  in_review: { label: "In review", tone: "default" },
  resolved: { label: "Resolved", tone: "success" },
  ready_for_retest: { label: "Ready for retest", tone: "info" },
  verified: { label: "Verified", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
  reopened: { label: "Reopened", tone: "danger" },
  wont_fix: { label: "Won’t fix", tone: "neutral" },
  duplicate: { label: "Duplicate", tone: "neutral" },
} as const
export type DefectStatusKey = keyof typeof defectMap
export const defectStatusMeta = defectMap

export function DefectStatusBadge({ status, className }: { status: DefectStatusKey; className?: string }) {
  const s = defectMap[status]
  return (
    <Badge variant="outline" className={cn("gap-1.5 text-foreground", className)}>
      <StatusDot tone={s.tone} />
      {s.label}
    </Badge>
  )
}

// ---------------------------------------------------------------- severity
const severityMap = {
  blocker: { label: "Blocker", variant: "danger" },
  critical: { label: "Critical", variant: "danger" },
  major: { label: "Major", variant: "warning" },
  minor: { label: "Minor", variant: "info" },
  trivial: { label: "Trivial", variant: "neutral" },
} as const
export type SeverityKey = keyof typeof severityMap

export function SeverityBadge({ severity, className }: { severity: SeverityKey; className?: string }) {
  const s = severityMap[severity]
  return (
    <Badge variant={s.variant} className={className}>
      {(severity === "critical" || severity === "blocker") && <AlertOctagon aria-hidden />}
      {s.label}
    </Badge>
  )
}

// ---------------------------------------------------------------- priority
const priorityMap = {
  critical: { label: "Critical", icon: AlertOctagon, cls: "text-danger" },
  high: { label: "High", icon: SignalHigh, cls: "text-warning" },
  medium: { label: "Medium", icon: SignalMedium, cls: "text-info" },
  low: { label: "Low", icon: SignalLow, cls: "text-muted-foreground" },
} as const
export type PriorityKey = keyof typeof priorityMap
export const priorityOrder: Record<PriorityKey, number> = { critical: 0, high: 1, medium: 2, low: 3 }

export function PriorityLabel({ priority, hideLabel = false, className }: { priority: PriorityKey; hideLabel?: boolean; className?: string }) {
  const p = priorityMap[priority]
  const Icon = p.icon
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-body-sm text-foreground", className)}>
      <Icon className={cn("size-3.5", p.cls)} aria-hidden />
      {hideLabel ? <span className="sr-only">{p.label}</span> : p.label}
    </span>
  )
}

// ---------------------------------------------------------------- automation / source
export function AutomationLabel({ value }: { value: "manual" | "automated" | "to_automate" }) {
  const map = {
    manual: { label: "Manual", icon: Hand, cls: "text-muted-foreground" },
    automated: { label: "Automated", icon: Bot, cls: "text-success" },
    to_automate: { label: "To automate", icon: Wand2, cls: "text-warning" },
  }[value]
  const Icon = map.icon
  return (
    <span className="inline-flex items-center gap-1.5 text-body-sm whitespace-nowrap">
      <Icon className={cn("size-3.5", map.cls)} aria-hidden />
      {map.label}
    </span>
  )
}

/** Health pill for projects / suites. */
export function HealthBadge({ health }: { health: "healthy" | "at_risk" | "critical" | "flaky" | "failing" }) {
  const map = {
    healthy: { label: "Healthy", tone: "success" as const },
    at_risk: { label: "At risk", tone: "warning" as const },
    flaky: { label: "Flaky", tone: "warning" as const },
    critical: { label: "Critical", tone: "danger" as const },
    failing: { label: "Failing", tone: "danger" as const },
  }[health]
  return (
    <Badge variant={map.tone} shape="pill" className="gap-1.5">
      <StatusDot tone={map.tone} />
      {map.label}
    </Badge>
  )
}

/** Monospace entity key like PAY-TC-204. */
export function EntityKey({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("font-mono text-caption text-muted-foreground tabular-nums", className)}>{children}</span>
}
