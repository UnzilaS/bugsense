import type { Metadata } from "next"
import { AiHistoryView } from "./view"

export const metadata: Metadata = { title: "AI generation history" }

export default function Page() {
  return <AiHistoryView />
}
