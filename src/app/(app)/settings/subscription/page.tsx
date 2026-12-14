import type { Metadata } from "next"
import { Suspense } from "react"
import { DashboardSkeleton } from "@/components/patterns/detail-skeleton"
import { getBilling } from "@/modules/billing/queries"
import { AppError } from "@/core/errors"
import { connection } from "next/server"
import { SubscriptionView, type Billing } from "./view"

export const metadata: Metadata = { title: "Subscription" }

async function loadBilling(): Promise<Billing | null> {
  try {
    return JSON.parse(JSON.stringify(await getBilling())) as Billing
  } catch (err) {
    // Billing is owner-only; everyone else sees an explanation instead.
    if (err instanceof AppError && err.code === "FORBIDDEN") return null
    throw err
  }
}

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  return <SubscriptionView billing={await loadBilling()} />
}

export default function Page() {
  return (
    <Suspense fallback={<DashboardSkeleton title="Subscription" />}>
      <Data />
    </Suspense>
  )
}
