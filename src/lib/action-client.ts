"use client"

import { toast } from "sonner"
import type { ActionResult } from "@/shared/types"

/**
 * Await a Server Action and report failures in a toast.
 * Returns the data on success, or null (after toasting) on failure.
 */
export async function call<T>(
  action: Promise<ActionResult<T>>,
  opts: { success?: string | ((data: T) => string); description?: string; error?: string } = {}
): Promise<T | null> {
  let res: ActionResult<T>
  try {
    res = await action
  } catch {
    toast.error(opts.error ?? "Something went wrong", { description: "Check your connection and try again." })
    return null
  }
  if (!res.ok) {
    toast.error(opts.error ?? errorTitle(res.error.code), { description: res.error.message })
    return null
  }
  if (opts.success) toast.success(typeof opts.success === "function" ? opts.success(res.data) : opts.success, { description: opts.description })
  return res.data
}

function errorTitle(code: string) {
  switch (code) {
    case "FORBIDDEN":
      return "You don’t have permission to do that"
    case "NOT_FOUND":
      return "It no longer exists"
    case "CONFLICT":
      return "That conflicts with existing data"
    case "VALIDATION":
      return "Please check the form"
    case "UNAUTHENTICATED":
      return "Please sign in again"
    default:
      return "Something went wrong"
  }
}

/** First message per field from an action's fieldErrors, for <Field error>. */
export function firstErrors(fieldErrors?: Record<string, string[]>) {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(fieldErrors ?? {})) if (v?.[0]) out[k] = v[0]
  return out
}
