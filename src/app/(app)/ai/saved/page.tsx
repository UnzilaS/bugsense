import type { Metadata } from "next"
import { AiSavedView } from "./view"

export const metadata: Metadata = { title: "Saved AI results" }

export default function Page() {
  return <AiSavedView />
}
