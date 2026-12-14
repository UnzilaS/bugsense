import type { Metadata } from "next"
import { TasksView } from "./view"

export const metadata: Metadata = { title: "My tasks" }

export default function Page() {
  return <TasksView />
}
