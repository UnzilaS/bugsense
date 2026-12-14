"use client"

import * as React from "react"
import Link from "next/link"
import { motion } from "motion/react"
import { Play, Bug, Sparkles, CheckCircle2, ArrowUpDown, ListTodo, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageHeader, StatCard } from "@/components/patterns/primitives"
import { EmptyState } from "@/components/patterns/feedback"
import { PriorityLabel, priorityOrder, type PriorityKey } from "@/components/patterns/status"
import { useWorkspace } from "@/components/shell/workspace"

export type MyTask = {
  id: string
  kind: "execution" | "defect" | "ai_review"
  title: string
  project: string
  priority: PriorityKey
  status: string
  href: string
}

const kindMeta = {
  execution: { label: "Tests to run", single: "Test run", icon: Play, cls: "text-info bg-info/12" },
  defect: { label: "Defects assigned to you", single: "Defect", icon: Bug, cls: "text-danger bg-danger/12" },
  ai_review: { label: "AI drafts to review", single: "AI review", icon: Sparkles, cls: "text-primary bg-primary/12" },
} as const
const order = ["execution", "defect", "ai_review"] as const

export function TasksView({ tasks }: { tasks: MyTask[] }) {
  const { projects } = useWorkspace()
  const [project, setProject] = React.useState("all")
  const [kind, setKind] = React.useState("all")
  const [sort, setSort] = React.useState<"priority" | "project">("priority")

  const list = tasks
    .filter((t) => (project === "all" || t.project === project) && (kind === "all" || t.kind === kind))
    .sort((a, b) => (sort === "priority" ? priorityOrder[a.priority] - priorityOrder[b.priority] : a.project.localeCompare(b.project)))
  const count = (k: MyTask["kind"]) => tasks.filter((t) => t.kind === k).length

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My tasks" description="Tests, defects and AI drafts waiting on you, across every project. Finish them where they live and they drop off this list." className="pb-0" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Open" value={tasks.length} icon={ListTodo} color="var(--primary)" />
        <StatCard index={1} label="Tests to run" value={count("execution")} icon={Play} color="var(--info)" />
        <StatCard index={2} label="Defects" value={count("defect")} icon={Bug} color="var(--danger)" />
        <StatCard index={3} label="AI reviews" value={count("ai_review")} icon={Sparkles} color="var(--primary)" />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 shadow-card">
        <Select value={project} onValueChange={setProject}>
          <SelectTrigger size="sm" className="w-40" aria-label="Project"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All projects</SelectItem>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={kind} onValueChange={setKind}>
          <SelectTrigger size="sm" className="w-44" aria-label="Type"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All types</SelectItem>{order.map((k) => <SelectItem key={k} value={k}>{kindMeta[k].single}</SelectItem>)}</SelectContent>
        </Select>
        <Button size="sm" variant="ghost" onClick={() => setSort((s) => (s === "priority" ? "project" : "priority"))}><ArrowUpDown /> Sort by {sort}</Button>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={tasks.length ? "No tasks match" : "Nothing on your plate"}
          description={tasks.length ? "Clear the filters to see everything." : "When a test is assigned to you, a defect lands on you or AI drafts need review, it shows up here."}
          secondaryAction={tasks.length ? <Button size="sm" variant="outline" onClick={() => { setProject("all"); setKind("all") }}>Clear filters</Button> : undefined}
        />
      ) : (
        order.map((k) => {
          const rows = list.filter((t) => t.kind === k)
          if (!rows.length) return null
          const m = kindMeta[k]
          return (
            <section key={k} aria-label={m.label}>
              <h2 className="mb-2 flex items-center gap-2 px-1 text-body-sm font-medium text-foreground">
                {m.label} <span className="text-caption font-normal text-subtle-foreground tabular-nums">{rows.length}</span>
              </h2>
              <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
                {rows.map((t, i) => (
                  <motion.div key={t.id} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: Math.min(i, 10) * 0.02 } }}>
                    <Link href={t.href} className="group flex items-center gap-3 border-b border-border px-4 py-3 last:border-0 hover:bg-accent/30">
                      <span className={cn("grid size-7 shrink-0 place-items-center rounded-md", m.cls)}><m.icon className="size-3.5" /></span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate text-body-sm font-medium group-hover:underline">{t.title}</span>
                        <div className="flex flex-wrap items-center gap-x-2 text-caption text-muted-foreground">
                          <span className="font-mono">{t.project}</span>·<span className="capitalize">{t.status.replace(/_/g, " ")}</span>
                        </div>
                      </div>
                      {t.status === "in_progress" && <Badge variant="info" dot className="hidden sm:inline-flex">In progress</Badge>}
                      <PriorityLabel priority={t.priority} className="hidden w-20 sm:flex" />
                      <ChevronRight className="size-4 text-subtle-foreground" />
                    </Link>
                  </motion.div>
                ))}
              </div>
            </section>
          )
        })
      )}
    </div>
  )
}
