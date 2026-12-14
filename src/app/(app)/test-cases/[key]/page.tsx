import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { DetailSkeleton } from "@/components/patterns/detail-skeleton"
import { getTestCase } from "@/modules/test-cases/queries"
import { AppError } from "@/core/errors"
import { projectOf } from "../../_data/keys"
import { TestCaseDetailView, type TestCaseDetail } from "./view"

export const metadata: Metadata = { title: "Test case" }

async function load(key: string): Promise<TestCaseDetail | null> {
  try {
    const c = await getTestCase(projectOf(key), key)
    return JSON.parse(JSON.stringify({ ...c, project: projectOf(key) })) as TestCaseDetail
  } catch (err) {
    if (err instanceof AppError && (err.code === "NOT_FOUND" || err.code === "VALIDATION")) return null
    throw err
  }
}

// The URL param is read inside Suspense so the route keeps a shared,
// instantly prefetchable shell (Next.js Cache Components + Partial Prefetching).
async function Detail({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  const tc = await load(decodeURIComponent(key).toUpperCase())
  if (!tc) notFound()
  return <TestCaseDetailView tc={tc} />
}

export default function Page({ params }: PageProps<"/test-cases/[key]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  )
}
