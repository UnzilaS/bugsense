import type { Metadata } from "next"
import { PersonalSettingsView } from "./view"

export const metadata: Metadata = { title: "Personal settings" }

export default function Page() {
  return <PersonalSettingsView />
}
