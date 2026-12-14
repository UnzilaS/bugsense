import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { testCases, testCaseByKey } from "@/mocks/data"
import { DetailSkeleton } from "@/components/patterns/detail-skeleton"
import { TestCaseDetailView } from "./view"

export const metadata: Metadata = { title: "Test case" }

export function generateStaticParams() {
  return testCases.map((x) => ({ key: x.key }))
}

// The URL param is read inside Suspense so the route keeps a shared,
// instantly prefetchable shell (Next.js Cache Components + Partial Prefetching).
async function Detail({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  if (!testCaseByKey(key)) notFound()
  return <TestCaseDetailView caseKey={key} />
}

export default function Page({ params }: PageProps<"/test-cases/[key]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  )
}