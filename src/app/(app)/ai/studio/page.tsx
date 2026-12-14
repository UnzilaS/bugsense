import type { Metadata } from "next"
import { AiStudioView } from "./view"

export const metadata: Metadata = { title: "AI Testing Studio" }

export default function Page() {
  return <AiStudioView />
}
