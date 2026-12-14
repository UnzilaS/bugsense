"use client"

import * as React from "react"
import Link from "next/link"
import { motion } from "motion/react"
import { toast } from "sonner"
import { Plus, Star, Search, LayoutGrid, List, FlaskConical, Bug, Target, MoreHorizontal, Archive, Settings, FolderKanban } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PageHeader, AvatarStack, Field } from "@/components/patterns/primitives"
import { EmptyState, useConfirm } from "@/components/patterns/feedback"
import { HealthBadge } from "@/components/patterns/status"
import { RadialProgress } from "@/components/charts/charts"
import { useQueryFlag } from "@/hooks/use-query-flag"
import { useRouter } from "next/navigation"
import { usePeople, useWorkspace } from "@/components/shell/workspace"
import { useServerState } from "@/hooks/use-server-state"
import { call, firstErrors } from "@/lib/action-client"
import { createProjectAction, starProjectAction, updateProjectAction } from "@/modules/projects/actions"
import type { Project } from "../_data/types"

const colors = ["#8B7CFF", "#38BDF8", "#32C98A", "#F5B94C", "#F06475", "#A78BFA"]

export function ProjectsView({ initial }: { initial: Project[] }) {
  const router = useRouter()
  const userById = usePeople()
  const { can } = useWorkspace()
  const [data, setData] = useServerState(initial)
  const [saving, setSaving] = React.useState(false)
  const [q, setQ] = React.useState("")
  const [layout, setLayout] = React.useState<"grid" | "list">("grid")
  const [sort, setSort] = React.useState("recent")
  const [health, setHealth] = React.useState("all")
  const [newFlag, setNewFlag] = useQueryFlag("new")
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState({ name: "", key: "", description: "", color: colors[0] })
  const [err, setErr] = React.useState<Record<string, string>>({})
  const [confirm, confirmDialog] = useConfirm()

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (newFlag) { setCreateOpen(true); setNewFlag(null) }
  }, [newFlag, setNewFlag])

  const filtered = data
    .filter((p) => (health === "all" ? true : p.health === health))
    .filter((p) => (p.name + p.key + p.description).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) : sort === "pass" ? b.passRate - a.passRate : sort === "defects" ? b.openDefects - a.openDefects : b.updatedAt.localeCompare(a.updatedAt)
    )
    .sort((a, b) => Number(b.starred) - Number(a.starred))

  const toggleStar = async (k: string) => {
    const starred = !data.find((p) => p.key === k)?.starred
    setData((d) => d.map((p) => (p.key === k ? { ...p, starred } : p)))
    const ok = await call(starProjectAction({ projectKey: k, starred }))
    if (!ok) setData((d) => d.map((p) => (p.key === k ? { ...p, starred: !starred } : p)))
    else router.refresh()
  }

  const archive = async (p: Project) => {
    const ok = await call(updateProjectAction({ projectKey: p.key, status: "ARCHIVED" }), { success: `${p.name} archived` })
    if (ok) {
      setData((d) => d.filter((x) => x.key !== p.key))
      router.refresh()
    }
  }

  const create = async () => {
    const e: Record<string, string> = {}
    if (form.name.trim().length < 2) e.name = "Name must be at least 2 characters."
    if (!/^[A-Z][A-Z0-9]{1,9}$/.test(form.key)) e.key = "Use 2–10 letters or digits, starting with a letter, e.g. PAY."
    else if (data.some((p) => p.key === form.key)) e.key = "This key is already used."
    setErr(e)
    if (Object.keys(e).length) return
    setSaving(true)
    const res = await createProjectAction({ key: form.key, name: form.name.trim(), description: form.description || null, color: form.color })
    setSaving(false)
    if (!res.ok) {
      setErr(firstErrors(res.error.fieldErrors))
      if (!res.error.fieldErrors) toast.error("Couldn’t create the project", { description: res.error.message })
      return
    }
    toast.success(`Project ${res.data.name} created`)
    setForm({ name: "", key: "", description: "", color: colors[0] })
    setCreateOpen(false)
    router.push(`/projects/${res.data.key}`)
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Projects"
        description="Each project holds its own requirements, test cases, plans and defects."
        actions={can["project:create"] ? <Button size="sm" onClick={() => setCreateOpen(true)}><Plus /> New project</Button> : undefined}
        className="pb-0"
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects…" className="h-7 pl-8 text-body-sm" aria-label="Search projects" />
        </div>
        <Select value={health} onValueChange={setHealth}>
          <SelectTrigger size="sm" className="h-7 w-36" aria-label="Filter by health"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All health</SelectItem>
            <SelectItem value="healthy">Healthy</SelectItem>
            <SelectItem value="at_risk">At risk</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger size="sm" className="h-7 w-40" aria-label="Sort"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="recent">Recently updated</SelectItem>
            <SelectItem value="name">Name</SelectItem>
            <SelectItem value="pass">Pass rate</SelectItem>
            <SelectItem value="defects">Open defects</SelectItem>
          </SelectContent>
        </Select>
        <Tabs value={layout} onValueChange={(v) => setLayout(v as "grid" | "list")} className="ml-auto">
          <TabsList className="h-7">
            <TabsTrigger value="grid" aria-label="Grid view"><LayoutGrid /></TabsTrigger>
            <TabsTrigger value="list" aria-label="List view"><List /></TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {filtered.length === 0 ? (
        data.length === 0 ? <EmptyState icon={FolderKanban} title="No projects yet" description={can["project:create"] ? "Create a project to start adding requirements and test cases." : "Ask a workspace admin to add you to a project."} primaryAction={can["project:create"] ? <Button size="sm" onClick={() => setCreateOpen(true)}><Plus /> New project</Button> : undefined} /> : <EmptyState icon={FolderKanban} title="No projects match" description="Try another search or health filter." primaryAction={<Button size="sm" variant="outline" onClick={() => { setQ(""); setHealth("all") }}>Clear filters</Button>} />
      ) : layout === "grid" ? (
        <motion.div layout className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p, i) => (
            <motion.div layout key={p.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
              <Link
                href={`/projects/${p.key}`}
                className="group flex h-full flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-card outline-none transition-all hover:-translate-y-0.5 hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg font-mono text-caption font-semibold text-[#0B0D12]" style={{ background: p.color }}>{p.key}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-heading-4 text-foreground group-hover:text-primary">{p.name}</div>
                    <div className="line-clamp-2 text-caption text-muted-foreground">{p.description}</div>
                  </div>
                  <button
                    onClick={(e) => { e.preventDefault(); toggleStar(p.key) }}
                    className="rounded-md p-1 text-subtle-foreground outline-none hover:bg-accent hover:text-warning focus-visible:ring-2 focus-visible:ring-ring/50"
                    aria-label={p.starred ? `Unstar ${p.name}` : `Star ${p.name}`}
                    aria-pressed={p.starred}
                  >
                    <Star className={cn("size-4", p.starred && "fill-warning text-warning")} />
                  </button>
                </div>
                <div className="flex items-center gap-4">
                  <RadialProgress value={p.passRate} size={56} color={p.passRate > 90 ? "var(--success)" : p.passRate > 85 ? "var(--warning)" : "var(--danger)"} label={`${Math.round(p.passRate)}%`} />
                  <div className="grid flex-1 grid-cols-3 gap-2 text-center">
                    {[[FlaskConical, p.cases, "Cases"], [Target, `${p.coverage}%`, "Coverage"], [Bug, p.openDefects, "Defects"]].map(([I, v, l]) => {
                      const Icon = I as typeof Bug
                      return (
                        <div key={l as string} className="flex flex-col items-center gap-0.5">
                          <Icon className="size-3.5 text-muted-foreground" />
                          <span className="text-body-sm font-semibold text-foreground tabular-nums">{v as React.ReactNode}</span>
                          <span className="text-[11px] text-muted-foreground">{l as string}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
                <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
                  <HealthBadge health={p.health} />
                  <span className="text-caption text-subtle-foreground">Release {p.release}</span>
                  <AvatarStack users={p.members.map(userById)} size="xs" max={3} />
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {filtered.map((p) => (
            <div key={p.key} className="flex items-center gap-4 border-b border-border px-4 py-3 last:border-0 hover:bg-accent/40">
              <button onClick={() => toggleStar(p.key)} aria-label={p.starred ? `Unstar ${p.name}` : `Star ${p.name}`} aria-pressed={p.starred} className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                <Star className={cn("size-4 text-subtle-foreground", p.starred && "fill-warning text-warning")} />
              </button>
              <span className="size-2.5 rounded-full" style={{ background: p.color }} />
              <Link href={`/projects/${p.key}`} className="min-w-0 flex-1 truncate text-body-sm font-medium hover:text-primary">{p.name}</Link>
              <span className="hidden font-mono text-caption text-muted-foreground sm:inline">{p.key}</span>
              <span className="hidden w-16 text-body-sm tabular-nums md:inline">{p.passRate}%</span>
              <span className="hidden w-20 text-body-sm text-muted-foreground tabular-nums md:inline">{p.openDefects} defects</span>
              <HealthBadge health={p.health} />
              <span className="hidden w-20 text-right text-caption text-subtle-foreground lg:inline">{timeAgo(p.updatedAt)}</span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`Actions for ${p.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild><Link href={`/projects/${p.key}`}><Settings /> Open</Link></DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => confirm({ title: `Archive ${p.name}?`, description: "Archived projects are read-only and hidden from this list. A project lead can restore it from the project settings.", confirmLabel: "Archive", destructive: true, onConfirm: () => archive(p) })}>
                    <Archive /> Archive
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create project</DialogTitle>
            <DialogDescription>The key prefixes every item, e.g. PAY-TC-104.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid grid-cols-[1fr_110px] gap-3">
              <Field label="Name" htmlFor="pj-name" required error={err.name}>
                <Input id="pj-name" autoFocus value={form.name} aria-invalid={!!err.name} onChange={(e) => setForm({ ...form, name: e.target.value, key: form.key || "" })} onBlur={() => !form.key && setForm((f) => ({ ...f, key: f.name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() }))} placeholder="Checkout Web" />
              </Field>
              <Field label="Key" htmlFor="pj-key" required error={err.key}>
                <Input id="pj-key" className="font-mono uppercase" maxLength={5} value={form.key} aria-invalid={!!err.key} onChange={(e) => setForm({ ...form, key: e.target.value.toUpperCase() })} placeholder="CHK" />
              </Field>
            </div>
            <Field label="Description" htmlFor="pj-desc" optional>
              <Textarea id="pj-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
            <div className="flex flex-col gap-1.5">
              <span className="text-body-sm font-medium">Color</span>
              <div className="flex gap-2" role="radiogroup" aria-label="Project color">
                {colors.map((c) => (
                  <button key={c} role="radio" aria-checked={form.color === c} aria-label={c} onClick={() => setForm({ ...form, color: c })} className={cn("size-7 rounded-md outline-none ring-offset-2 ring-offset-popover transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring", form.color === c && "ring-2 ring-foreground")} style={{ background: c }} />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={create} disabled={saving}>{saving ? "Creating…" : "Create project"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </div>
  )
}
