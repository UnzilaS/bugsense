"use client"

import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useWorkspace } from "@/components/shell/workspace"

/** Shared filter bar for analytics pages: project, time range and CSV export. */
export function AnalyticsToolbar({
  range,
  setRange,
  project,
  setProject,
  onExport,
  ranges = ["7d", "14d", "30d"],
}: {
  range: string
  setRange: (v: string) => void
  project: string
  setProject: (v: string) => void
  onExport: () => void
  ranges?: string[]
}) {
  const { projects } = useWorkspace()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={project} onValueChange={setProject}>
        <SelectTrigger size="sm" className="w-40" aria-label="Project"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All projects</SelectItem>
          {projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}
        </SelectContent>
      </Select>
      {ranges.length > 0 && (
      <Tabs value={range} onValueChange={setRange}>
        <TabsList aria-label="Time range">
          {ranges.map((r) => <TabsTrigger key={r} value={r}>{r}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      )}
      <Button size="sm" variant="outline" onClick={onExport}><Download /> Export CSV</Button>
    </div>
  )
}
