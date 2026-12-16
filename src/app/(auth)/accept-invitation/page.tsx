import { Suspense } from "react"
import type { Metadata } from "next"
import { Loader2 } from "lucide-react"
import { AcceptInvitationView } from "./view"

export const metadata: Metadata = { title: "Accept invitation" }

async function Invitation({ searchParams }: { searchParams: PageProps<"/accept-invitation">["searchParams"] }) {
  const sp = await searchParams
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null
  return <AcceptInvitationView ticket={one(sp.__clerk_ticket)} status={one(sp.__clerk_status)} />
}

export default function AcceptInvitationPage(props: PageProps<"/accept-invitation">) {
  return (
    <Suspense fallback={<Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />}>
      <Invitation searchParams={props.searchParams} />
    </Suspense>
  )
}