import type { Metadata } from "next"
import { DefectsView } from "./view"

export const metadata: Metadata = { title: "Defects" }

export default function Page() {
  return <DefectsView />
}
