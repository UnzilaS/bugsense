import type { Metadata } from "next"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { projects, projectByKey } from "@/mocks/data"
import { DetailSkeleton } from "@/components/patterns/detail-skeleton"
import { ProjectDetailView } from "./view"

export const metadata: Metadata = { title: "Project" }

export function generateStaticParams() {
  return projects.map((x) => ({ key: x.key }))
}

async function Detail({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  if (!projectByKey(key)) notFound()
  return <ProjectDetailView projectKey={key} />
}

export default function Page({ params }: PageProps<"/projects/[key]">) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Detail params={params} />
    </Suspense>
  )
}
