"use client"

/**
 * Lightweight SVG charts drawn with design tokens. They cover the dashboard
 * and analytics needs (stacked area, grouped/stacked bars, donut, radial,
 * horizontal bars, heatmap) without a chart dependency. If richer charting is
 * needed later, swap for Recharts (docs/SYSTEM_ARCHITECTURE.md) behind the
 * same props.
 */

import * as React from "react"
import { motion } from "motion/react"
import { cn } from "@/lib/utils"

export type Series = { key: string; label: string; color: string }

function useHover() {
  const [i, setI] = React.useState<number | null>(null)
  return [i, setI] as const
}

function niceMax(v: number) {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10
  return m * p
}

export function Legend({ items, className }: { items: { label: string; color: string; value?: React.ReactNode }[]; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-caption text-muted-foreground", className)}>
      {items.map((s) => (
        <span key={s.label} className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-[3px]" style={{ background: s.color }} />
          {s.label}
          {s.value !== undefined && <span className="text-foreground tabular-nums">{s.value}</span>}
        </span>
      ))}
    </div>
  )
}

function Tooltip({ x, y, title, rows, width }: { x: number; y: number; title: string; rows: { label: string; color: string; value: React.ReactNode }[]; width: number }) {
  const left = Math.min(Math.max(x, 70), width - 70)
  return (
    <div
      className="pointer-events-none absolute z-10 min-w-36 -translate-x-1/2 -translate-y-full rounded-lg border border-border bg-popover px-3 py-2 text-caption shadow-popover"
      style={{ left, top: y - 8 }}
    >
      <div className="mb-1 font-medium text-foreground">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 text-muted-foreground">
          <span className="size-2 rounded-[3px]" style={{ background: r.color }} />
          {r.label}
          <span className="ml-auto pl-3 text-foreground tabular-nums">{r.value}</span>
        </div>
      ))}
    </div>
  )
}

function useWidth<T extends HTMLElement>() {
  const ref = React.useRef<T>(null)
  const [w, setW] = React.useState(600)
  React.useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

// ---------------------------------------------------------------- Stacked area / line
export function AreaChart<T extends Record<string, unknown>>({
  data,
  series,
  xKey,
  height = 240,
  stacked = true,
  className,
  valueFormat = (v: number) => String(v),
}: {
  data: T[]
  series: Series[]
  xKey: keyof T
  height?: number
  stacked?: boolean
  className?: string
  valueFormat?: (v: number) => string
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useHover()
  const pad = { l: 36, r: 8, t: 12, b: 24 }
  const iw = Math.max(10, width - pad.l - pad.r)
  const ih = height - pad.t - pad.b
  const totals = data.map((d) => series.reduce((a, s) => a + (stacked ? Number(d[s.key]) : 0), 0))
  const max = niceMax(stacked ? Math.max(...totals) : Math.max(...data.flatMap((d) => series.map((s) => Number(d[s.key])))))
  const x = (i: number) => pad.l + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw)
  const y = (v: number) => pad.t + ih - (v / max) * ih
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max)

  // build cumulative layers
  const layers = series.map((s, si) => {
    const top = data.map((d) => (stacked ? series.slice(0, si + 1).reduce((a, ss) => a + Number(d[ss.key]), 0) : Number(d[s.key])))
    const bottom = data.map((d) => (stacked ? series.slice(0, si).reduce((a, ss) => a + Number(d[ss.key]), 0) : 0))
    const line = top.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ")
    const area = `${line} ${bottom.map((v, i) => `L${x(data.length - 1 - i)},${y(bottom[data.length - 1 - i])}`).join(" ")} Z`
    return { s, line, area }
  })

  const labelEvery = Math.ceil(data.length / Math.max(2, Math.floor(iw / 70)))

  return (
    <div ref={ref} className={cn("relative w-full", className)} style={{ height }}>
      <svg width={width} height={height} className="overflow-visible" role="img" aria-label="Trend chart">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeDasharray={t ? "3 4" : undefined} />
            <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-subtle-foreground text-[10px] tabular-nums">
              {valueFormat(Math.round(t))}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          i % labelEvery === 0 ? (
            <text key={i} x={x(i)} y={height - 6} textAnchor="middle" className="fill-subtle-foreground text-[10px]">
              {String(d[xKey])}
            </text>
          ) : null
        )}
        {[...layers].reverse().map(({ s, area, line }) => (
          <g key={s.key}>
            {stacked && <motion.path d={area} fill={s.color} initial={{ opacity: 0 }} animate={{ opacity: 0.14 }} transition={{ duration: 0.6 }} />}
            <motion.path
              d={line}
              fill="none"
              stroke={s.color}
              strokeWidth={1.75}
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            />
          </g>
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke="var(--border-strong)" />
            {layers.map(({ s }, si) => {
              const v = stacked ? series.slice(0, si + 1).reduce((a, ss) => a + Number(data[hover][ss.key]), 0) : Number(data[hover][s.key])
              return <circle key={s.key} cx={x(hover)} cy={y(v)} r={3.5} fill="var(--card)" stroke={s.color} strokeWidth={2} />
            })}
          </g>
        )}
        <rect
          x={pad.l}
          y={pad.t}
          width={iw}
          height={ih}
          fill="transparent"
          onMouseMove={(e) => {
            const r = (e.currentTarget as SVGRectElement).getBoundingClientRect()
            const rel = (e.clientX - r.left) / r.width
            setHover(Math.round(rel * (data.length - 1)))
          }}
          onMouseLeave={() => setHover(null)}
        />
      </svg>
      {hover !== null && (
        <Tooltip
          x={x(hover)}
          y={pad.t + 8}
          width={width}
          title={String(data[hover][xKey])}
          rows={series.map((s) => ({ label: s.label, color: s.color, value: valueFormat(Number(data[hover][s.key])) }))}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Bar chart (grouped or stacked)
export function BarChart<T extends Record<string, unknown>>({
  data,
  series,
  xKey,
  height = 220,
  stacked = false,
  className,
}: {
  data: T[]
  series: Series[]
  xKey: keyof T
  height?: number
  stacked?: boolean
  className?: string
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useHover()
  const pad = { l: 32, r: 4, t: 10, b: 24 }
  const iw = Math.max(10, width - pad.l - pad.r)
  const ih = height - pad.t - pad.b
  const max = niceMax(
    stacked ? Math.max(...data.map((d) => series.reduce((a, s) => a + Number(d[s.key]), 0))) : Math.max(...data.flatMap((d) => series.map((s) => Number(d[s.key]))))
  )
  const band = iw / data.length
  const gap = Math.min(16, band * 0.3)
  const bw = stacked ? band - gap : (band - gap) / series.length
  const y = (v: number) => (v / max) * ih

  return (
    <div ref={ref} className={cn("relative w-full", className)} style={{ height }}>
      <svg width={width} height={height} role="img" aria-label="Bar chart">
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={pad.t + ih - t * ih} y2={pad.t + ih - t * ih} stroke="var(--border)" strokeDasharray={t ? "3 4" : undefined} />
            <text x={pad.l - 8} y={pad.t + ih - t * ih} dy="0.32em" textAnchor="end" className="fill-subtle-foreground text-[10px] tabular-nums">
              {Math.round(t * max)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          let acc = 0
          const x0 = pad.l + i * band + gap / 2
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + i * band} y={pad.t} width={band} height={ih} fill={hover === i ? "var(--accent)" : "transparent"} opacity={0.5} rx={4} />
              {series.map((s, si) => {
                const v = Number(d[s.key])
                const h = y(v)
                const bx = stacked ? x0 : x0 + si * bw
                const by = stacked ? pad.t + ih - y(acc) - h : pad.t + ih - h
                acc += v
                return (
                  <motion.rect
                    key={s.key}
                    x={bx}
                    width={Math.max(2, bw - (stacked ? 0 : 2))}
                    rx={stacked ? 2 : 3}
                    fill={s.color}
                    initial={{ height: 0, y: pad.t + ih }}
                    animate={{ height: h, y: by }}
                    transition={{ duration: 0.6, delay: i * 0.02, ease: [0.16, 1, 0.3, 1] }}
                  />
                )
              })}
              <text x={x0 + (band - gap) / 2} y={height - 6} textAnchor="middle" className="fill-subtle-foreground text-[10px]">
                {String(d[xKey])}
              </text>
            </g>
          )
        })}
      </svg>
      {hover !== null && (
        <Tooltip
          x={pad.l + hover * band + band / 2}
          y={pad.t + 10}
          width={width}
          title={String(data[hover][xKey])}
          rows={series.map((s) => ({ label: s.label, color: s.color, value: Number(data[hover][s.key]) }))}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Donut
export function DonutChart({
  data,
  size = 180,
  thickness = 18,
  centerLabel,
  centerValue,
  className,
}: {
  data: { name: string; value: number; color: string }[]
  size?: number
  thickness?: number
  centerLabel?: string
  centerValue?: React.ReactNode
  className?: string
}) {
  const [hover, setHover] = useHover()
  const total = data.reduce((a, d) => a + d.value, 0) || 1
  const r = size / 2 - thickness / 2
  const c = 2 * Math.PI * r
  const lens = data.map((d) => (d.value / total) * c)
  const offsets = lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0))
  const active = hover !== null ? data[hover] : null
  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label={data.map((d) => `${d.name} ${d.value}`).join(", ")}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={thickness} />
        {data.map((d, i) => {
          const len = lens[i]
          return (
            <motion.circle
              key={d.name}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={d.color}
              strokeWidth={hover === i ? thickness + 4 : thickness}
              strokeDashoffset={-offsets[i]}
              initial={{ strokeDasharray: `0 ${c}` }}
              animate={{ strokeDasharray: `${Math.max(0, len - 2)} ${c}` }}
              transition={{ duration: 0.8, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              className="cursor-pointer transition-[stroke-width]"
            />
          )
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-heading text-heading-2 text-foreground tabular-nums">{active ? active.value : centerValue}</span>
        <span className="text-caption text-muted-foreground">{active ? active.name : centerLabel}</span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Radial progress
export function RadialProgress({ value, size = 64, thickness = 6, color = "var(--primary)", label }: { value: number; size?: number; thickness?: number; color?: string; label?: React.ReactNode }) {
  const r = size / 2 - thickness / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`${value}%`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--muted)" strokeWidth={thickness} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (value / 100) * c }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-caption font-semibold text-foreground tabular-nums">{label ?? `${value}%`}</span>
    </div>
  )
}

// ---------------------------------------------------------------- Horizontal bars
export function HBarList({
  items,
  max,
  className,
  format = (v: number) => String(v),
}: {
  items: { label: React.ReactNode; value: number; color?: string; hint?: React.ReactNode }[]
  max?: number
  className?: string
  format?: (v: number) => string
}) {
  const m = max ?? Math.max(...items.map((i) => i.value), 1)
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      {items.map((it, i) => (
        <div key={i} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3 text-body-sm">
            <span className="min-w-0 truncate text-foreground">{it.label}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {it.hint}
              {it.hint ? " · " : ""}
              {format(it.value)}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full rounded-full"
              style={{ background: it.color ?? "var(--primary)" }}
              initial={{ width: 0 }}
              animate={{ width: `${(it.value / m) * 100}%` }}
              transition={{ duration: 0.7, delay: i * 0.04, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- Heatmap grid
export function Heatmap({
  rows,
  cols,
  value,
  color = "var(--primary)",
  format = (v: number) => String(v),
  max,
}: {
  rows: string[]
  cols: string[]
  value: (r: string, c: string) => number
  color?: string
  format?: (v: number) => string
  max?: number
}) {
  const all = rows.flatMap((r) => cols.map((c) => value(r, c)))
  const m = max ?? Math.max(...all, 1)
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-1 text-caption">
        <thead>
          <tr>
            <th />
            {cols.map((c) => (
              <th key={c} className="px-1 pb-1 text-center font-medium text-muted-foreground">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th className="pr-3 text-left font-normal whitespace-nowrap text-foreground">{r}</th>
              {cols.map((c) => {
                const v = value(r, c)
                const pct = v / m
                return (
                  <td
                    key={c}
                    title={`${r} · ${c}: ${format(v)}`}
                    className="h-8 min-w-12 rounded-md text-center tabular-nums transition-transform hover:scale-105"
                    style={{
                      background: v === 0 ? "var(--muted)" : `color-mix(in oklab, ${color} ${Math.round(15 + pct * 75)}%, transparent)`,
                      color: pct > 0.55 ? "#0B0D12" : "var(--foreground)",
                    }}
                  >
                    {format(v)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
