import type { Metadata } from "next"
import { SubscriptionView } from "./view"

export const metadata: Metadata = { title: "Subscription" }

export default function Page() {
  return <SubscriptionView />
}
