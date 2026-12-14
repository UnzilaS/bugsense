import type { Metadata } from "next"
import { Suspense } from "react"
import { CardGridSkeleton } from "@/components/patterns/detail-skeleton"
import { listIntegrations } from "@/modules/integrations/queries"
import { connection } from "next/server"
import { IntegrationsView, type IntegrationRow } from "./view"

export const metadata: Metadata = { title: "Integrations" }

async function Data() {
  // Per-request data: never prerender at build time.
  await connection()
  const { items, canManage } = await listIntegrations()
  const rows: IntegrationRow[] = items.map((i) => ({
    id: i.id,
    provider: i.provider,
    name: i.name,
    status: i.status.toLowerCase() as IntegrationRow["status"],
    hasCredentials: i.hasCredentials,
    config: (i.config as Record<string, string | number | boolean | null> | undefined) ?? null,
    lastSyncAt: i.lastSyncAt ? new Date(i.lastSyncAt).toISOString() : null,
    lastError: i.lastError,
    createdAt: new Date(i.createdAt).toISOString(),
  }))
  return <IntegrationsView initial={rows} canManage={canManage} />
}

export default function Page() {
  return (
    <Suspense fallback={<CardGridSkeleton title="Integrations" />}>
      <Data />
    </Suspense>
  )
}
