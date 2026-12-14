import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { defects, defectByKey } from "@/mocks/data"
import { DetailSkeleton } from "@/components/patterns/detail-skeleton"
import { DefectDetailView } from "./view"

export const metadata: Metadata = { title: "Defect" }

export function generateStaticParams() {
  return defects.map((x) => ({ key: x.key }))
}

// The URL param is read inside Suspense so the route keeps a shared,
// instantly prefetchable shell (Next.js Cache Components + Partial Prefetching).
async function Detail({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  if (!defectByKey(key)) notFound()
  return <DefectDetailView defectKey={key} />
}

export default function Page({ params }: PageProps<"/defects/[key]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  )
}