import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { loadTestCases, loadTestPlans } from "../_data/map"
import { TestCasesView } from "./view"

export const metadata: Metadata = { title: "Test Cases" }

async function Data() {
  const [cases, plans] = await Promise.all([loadTestCases(), loadTestPlans(undefined, { limit: 200, filters: { status: ["ACTIVE", "DRAFT"] } })])
  return <TestCasesView initial={cases} plans={plans.map((p) => ({ key: p.key, name: p.name, project: p.project }))} />
}

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton title="Test Cases" stats={false} />}>
      <Data />
    </Suspense>
  )
}