import type { Metadata } from "next"
import { DesignSystemShowcase } from "./showcase"

export const metadata: Metadata = { title: "Design System" }

export default function DesignSystemPage() {
  return <DesignSystemShowcase />
}
