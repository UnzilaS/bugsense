"use client"

import { useId } from "react"
import { cn } from "@/lib/utils"

/** BugSense mark: a lens/hex with a scan line. Pure SVG, inherits nothing. */
export function LogoMark({ className }: { className?: string }) {
  // Unique gradient id per instance: a shared id breaks when the first instance is display:none.
  const gid = useId()
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7", className)}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#A397FF" />
          <stop offset="0.55" stopColor="#8B7CFF" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="9" fill={`url(#${gid})`} />
      <rect x="1.5" y="1.5" width="29" height="29" rx="8.5" fill="none" stroke="white" strokeOpacity=".25" />
      <path
        d="M16 7.5 23.4 11.75v8.5L16 24.5l-7.4-4.25v-8.5L16 7.5Z"
        fill="none"
        stroke="#0B0D12"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M11.5 16h9" stroke="#0B0D12" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16" cy="16" r="1.9" fill="#0B0D12" />
    </svg>
  )
}

export function Logo({ className, showText = true }: { className?: string; showText?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      {showText && (
        <span className="font-heading text-[15px] font-semibold tracking-[-0.02em] text-foreground">
          BugSense
        </span>
      )}
    </span>
  )
}
