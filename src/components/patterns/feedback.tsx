"use client"

import * as React from "react"
import { motion } from "motion/react"
import { AlertTriangle, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

// ---------------------------------------------------------------- EmptyState
export function EmptyState({
  icon: Icon,
  title,
  description,
  primaryAction,
  secondaryAction,
  className,
  compact = false,
}: {
  icon: LucideIcon
  title: string
  description?: React.ReactNode
  primaryAction?: React.ReactNode
  secondaryAction?: React.ReactNode
  className?: string
  compact?: boolean
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn(
        "relative flex flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-border text-center",
        compact ? "gap-3 px-6 py-10" : "gap-4 px-6 py-16",
        className
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)] opacity-60" />
      <div className="relative grid size-12 place-items-center rounded-xl border border-border bg-card shadow-card">
        <div className="absolute inset-0 rounded-xl bg-brand-glow" />
        <Icon className="relative size-5 text-primary" />
      </div>
      <div className="relative flex max-w-sm flex-col gap-1.5">
        <h3 className="text-heading-4 text-foreground">{title}</h3>
        {description && <p className="text-body-sm text-muted-foreground">{description}</p>}
      </div>
      {(primaryAction || secondaryAction) && (
        <div className="relative flex flex-wrap items-center justify-center gap-2">
          {primaryAction}
          {secondaryAction}
        </div>
      )}
    </motion.div>
  )
}

// ---------------------------------------------------------------- ConfirmDialog
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  /** When set, the user must type this text to enable the confirm button. */
  typeToConfirm,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  title: string
  description?: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  typeToConfirm?: string
  onConfirm: () => unknown
}) {
  const [typed, setTyped] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const id = React.useId()
  const canConfirm = !typeToConfirm || typed === typeToConfirm

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) setTyped("")
        onOpenChange(v)
      }}
    >
      <DialogContent showCloseButton={false} className="sm:max-w-[420px]">
        <DialogHeader className="flex-row items-start gap-3">
          {destructive && (
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-danger/12 text-danger">
              <AlertTriangle className="size-4" />
            </span>
          )}
          <div className="flex flex-col gap-1.5">
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </div>
        </DialogHeader>
        {typeToConfirm && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-caption text-muted-foreground">
              Type <span className="font-mono text-foreground">{typeToConfirm}</span> to confirm
            </label>
            <Input id={id} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={!canConfirm}
            loading={busy}
            onClick={async () => {
              setBusy(true)
              await onConfirm()
              setBusy(false)
              setTyped("")
              onOpenChange(false)
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Hook for one-off confirmations: const [confirm, dialog] = useConfirm(); */
export function useConfirm() {
  const [state, setState] = React.useState<null | (Omit<React.ComponentProps<typeof ConfirmDialog>, "open" | "onOpenChange">)>(null)
  const confirm = React.useCallback((opts: Omit<React.ComponentProps<typeof ConfirmDialog>, "open" | "onOpenChange">) => setState(opts), [])
  const dialog = state ? (
    <ConfirmDialog {...state} open={!!state} onOpenChange={(v) => !v && setState(null)} />
  ) : null
  return [confirm, dialog] as const
}

// ---------------------------------------------------------------- Skeleton presets
export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card" aria-busy aria-label="Loading table">
      <div className="flex gap-4 border-b border-border px-4 py-3">
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className={cn("h-3", i === 0 ? "w-40" : "w-20")} />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4 border-b border-border px-4 py-3.5 last:border-0">
          <Skeleton className="size-4 rounded-xs" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 flex-1" style={{ maxWidth: `${50 + ((r * 13) % 35)}%` }} />
          <Skeleton className="h-5 w-16 rounded-sm" />
          <Skeleton className="size-6 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3 rounded-xl border border-border bg-card p-4", className)} aria-busy aria-label="Loading">
      <div className="flex items-center gap-2">
        <Skeleton className="size-6 rounded-md" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="h-7 w-28" />
      <Skeleton className="h-3 w-36" />
    </div>
  )
}

export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex h-64 items-end gap-2 rounded-xl border border-border bg-card p-5", className)} aria-busy aria-label="Loading chart">
      {Array.from({ length: 18 }).map((_, i) => (
        <Skeleton key={i} className="flex-1 rounded-sm" style={{ height: `${30 + ((i * 37) % 60)}%` }} />
      ))}
    </div>
  )
}

/** Simulated latency for sample data so loading states are visible in dev. */
export function useSimulatedLoading(ms = 650) {
  const [loading, setLoading] = React.useState(true)
  React.useEffect(() => {
    const t = setTimeout(() => setLoading(false), ms)
    return () => clearTimeout(t)
  }, [ms])
  return loading
}
