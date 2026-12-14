import type { Metadata } from "next"
import { Suspense } from "react"
import { ListSkeleton } from "@/components/patterns/detail-skeleton"
import { getOrganization } from "@/modules/organization/queries"
import { connection } from "next/server"
import { WorkspaceSettingsView, type OrgSettings } from "./view"

export const metadata: Metadata = { title: "Workspace settings" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  const org = await getOrganization()
  return (
    <WorkspaceSettingsView
      org={{ name: org.name, slug: org.slug, createdAt: String(org.createdAt), settings: (org.settings ?? {}) as OrgSettings }}
      can={org.can}
    />
  )
}

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton title="Workspace settings" stats={false} rows={4} />}>
      <Data />
    </Suspense>
  )
}
