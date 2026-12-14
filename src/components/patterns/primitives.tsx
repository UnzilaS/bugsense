"use client"

import * as React from "react"
import { motion } from "motion/react"
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Label } from "@/components/ui/label"

// ---------------------------------------------------------------- PageHeader
export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  children,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  eyebrow?: React.ReactNode
  actions?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-4 pb-6", className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1.5">
          {eyebrow && <div className="text-micro text-subtle-foreground uppercase">{eyebrow}</div>}
          <h1 className="text-heading-1 text-foreground">{title}</h1>
          {description && <p className="max-w-2xl text-body text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

// ---------------------------------------------------------------- Section
export function Section({
  title,
  description,
  actions,
  children,
  className,
  id,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
  id?: string
}) {
  return (
    <section id={id} className={cn("scroll-mt-20", className)}>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-heading-3 text-foreground">{title}</h2>
          {description && <p className="mt-1 text-body-sm text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}

// ---------------------------------------------------------------- Sparkline
export function Sparkline({
  data,
  className,
  color = "var(--primary)",
  height = 32,
  fill = true,
}: {
  data: number[]
  className?: string
  color?: string
  height?: number
  fill?: boolean
}) {
  const id = React.useId()
  const w = 100
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, height - 2 - ((v - min) / range) * (height - 4)])
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(" ")
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className={cn("w-full overflow-visible", className)} style={{ height }} aria-hidden>
      {fill && (
        <>
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.28" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${d} L${w},${height} L0,${height} Z`} fill={`url(#${id})`} />
        </>
      )}
      <path d={d} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

// ---------------------------------------------------------------- StatCard (KPI)
export function StatCard({
  label,
  value,
  unit,
  delta,
  deltaLabel = "vs last 30d",
  invertDelta = false,
  icon: Icon,
  series,
  color = "var(--primary)",
  className,
  index = 0,
}: {
  label: string
  value: React.ReactNode
  unit?: string
  delta?: number
  deltaLabel?: string
  /** For metrics where down is good (defects, MTTR). */
  invertDelta?: boolean
  icon?: LucideIcon
  series?: number[]
  color?: string
  className?: string
  index?: number
}) {
  const positive = delta !== undefined && (invertDelta ? delta < 0 : delta > 0)
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.04, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        "group relative flex flex-col gap-3 overflow-hidden rounded-xl border border-border bg-card p-4 shadow-card transition-colors hover:border-border-strong",
        className
      )}
    >
      <div className="flex items-center gap-2 text-body-sm text-muted-foreground">
        {Icon && (
          <span className="grid size-6 place-items-center rounded-md bg-elevated text-foreground ring-1 ring-border">
            <Icon className="size-3.5" style={{ color }} />
          </span>
        )}
        <span className="truncate">{label}</span>
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-baseline gap-1">
          <span className="font-heading text-[26px] leading-none font-semibold tracking-[-0.03em] text-foreground tabular-nums">{value}</span>
          {unit && <span className="text-body-sm text-muted-foreground">{unit}</span>}
        </div>
        {series && <Sparkline data={series} color={color} className="w-24" height={30} />}
      </div>
      {delta !== undefined && (
        <div className="flex items-center gap-1.5 text-caption">
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-xs px-1 py-px font-medium tabular-nums",
              positive ? "bg-success/12 text-success-foreground" : "bg-danger/12 text-danger-foreground"
            )}
          >
            {delta > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {Math.abs(delta)}
            {typeof value === "string" && value.endsWith("%") ? "pt" : "%"}
          </span>
          <span className="text-subtle-foreground">{deltaLabel}</span>
        </div>
      )}
    </motion.div>
  )
}

// ---------------------------------------------------------------- UserAvatar / AvatarStack
export type AvatarUser = { name: string; initials: string; color: string }

export function UserAvatar({ user, size = "sm", showName = false, className }: { user: AvatarUser; size?: "xs" | "sm" | "md" | "lg"; showName?: boolean; className?: string }) {
  const sz = { xs: "size-5", sm: "size-6", md: "size-8", lg: "size-10" }[size]
  const tx = { xs: "text-[8px]", sm: "text-[9.5px]", md: "text-[11px]", lg: "text-body-sm" }[size]
  const av = (
    <Avatar className={cn(sz, "ring-2 ring-card", className)}>
      <AvatarFallback
        className={cn("font-semibold tracking-tight text-[#0B0D12]", tx)}
        style={{ background: user.color }}
      >
        {user.initials}
      </AvatarFallback>
    </Avatar>
  )
  if (!showName) return av
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      {av}
      <span className="truncate text-body-sm text-foreground">{user.name}</span>
    </span>
  )
}

export function AvatarStack({ users, max = 4, size = "sm" }: { users: AvatarUser[]; max?: number; size?: "xs" | "sm" | "md" }) {
  const shown = users.slice(0, max)
  const rest = users.length - shown.length
  return (
    <div className="flex -space-x-1.5">
      {shown.map((u) => (
        <Tooltip key={u.name}>
          <TooltipTrigger asChild>
            <span tabIndex={0} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <UserAvatar user={u} size={size} />
            </span>
          </TooltipTrigger>
          <TooltipContent>{u.name}</TooltipContent>
        </Tooltip>
      ))}
      {rest > 0 && (
        <span className="z-10 grid size-6 place-items-center rounded-full bg-elevated text-[10px] font-medium text-muted-foreground ring-2 ring-card">
          +{rest}
        </span>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Field (form wrapper)
export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
  optional,
}: {
  label: string
  htmlFor?: string
  hint?: React.ReactNode
  error?: string
  required?: boolean
  optional?: boolean
  children: React.ReactNode
  className?: string
}) {
  const hintId = htmlFor ? `${htmlFor}-hint` : undefined
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-body-sm font-medium text-foreground">
        {label}
        {required && <span className="text-danger" aria-hidden>*</span>}
        {optional && <span className="font-normal text-subtle-foreground">(optional)</span>}
      </Label>
      {children}
      {error ? (
        <p id={hintId} role="alert" className="text-caption text-danger-foreground">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-caption text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------- Meter (thin progress with segments)
export function SegmentedBar({
  segments,
  className,
  height = 6,
}: {
  segments: { value: number; color: string; label: string }[]
  className?: string
  height?: number
}) {
  const total = segments.reduce((a, s) => a + s.value, 0) || 1
  return (
    <div
      className={cn("flex w-full gap-px overflow-hidden rounded-full bg-muted", className)}
      style={{ height }}
      role="img"
      aria-label={segments.map((s) => `${s.label} ${s.value}`).join(", ")}
    >
      {segments.map((s) =>
        s.value > 0 ? (
          <motion.span
            key={s.label}
            initial={{ width: 0 }}
            animate={{ width: `${(s.value / total) * 100}%` }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            style={{ background: s.color }}
            className="h-full first:rounded-l-full last:rounded-r-full"
          />
        ) : null
      )}
    </div>
  )
}

// ---------------------------------------------------------------- FadeIn wrapper
export function FadeIn({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
