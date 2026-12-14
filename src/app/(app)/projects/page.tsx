import type { Metadata } from "next"
import { Suspense } from "react"
import { CardGridSkeleton } from "@/components/patterns/detail-skeleton"
import { loadProjects } from "../_data/projects"
import { connection } from "next/server"
import { ProjectsView } from "./view"

export const metadata: Metadata = { title: "Projects" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  return <ProjectsView initial={await loadProjects()} />
}

export default function Page() {
  return (
    <Suspense fallback={<CardGridSkeleton title="Projects" />}>
      <Data />
    </Suspense>
  )
}
