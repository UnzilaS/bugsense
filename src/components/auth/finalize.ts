"use client"

import type { SetActiveNavigate } from "@clerk/nextjs/types"

/** Only same-site paths are allowed as a post-login destination (no open redirects). */
export function safeRedirect(fallback = "/dashboard") {
  if (typeof window === "undefined") return fallback
  const raw = new URLSearchParams(window.location.search).get("redirect_url")
  if (!raw) return fallback
  try {
    const url = new URL(raw, window.location.origin)
    if (url.origin !== window.location.origin) return fallback
    if (/^\/(sign-in|sign-up|forgot-password)/.test(url.pathname)) return fallback
    return url.pathname + url.search + url.hash
  } catch {
    return fallback
  }
}

/** `navigate` callback for signIn/signUp.finalize(): go to `to` once the session is active. */
export function navigateTo(to: string, push: (url: string) => void): SetActiveNavigate {
  return async ({ session, decorateUrl }) => {
    // Session tasks (e.g. choose an organization) are handled by Clerk's taskUrls.
    if (session?.currentTask) return
    const url = decorateUrl(to)
    if (url.startsWith("http")) window.location.href = url
    else push(url)
  }
}
