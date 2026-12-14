import type { Metadata } from "next"
import { WorkspaceSettingsView } from "./view"

export const metadata: Metadata = { title: "Workspace settings" }

export default function Page() {
  return <WorkspaceSettingsView />
}
