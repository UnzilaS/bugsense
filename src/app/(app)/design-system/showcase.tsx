"use client"

import * as React from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import {
  Plus,
  Sparkles,
  Trash2,
  Download,
  Play,
  Settings2,
  MoreHorizontal,
  Copy,
  Pencil,
  Archive,
  Share2,
  FlaskConical,
  Bug,
  Target,
  CheckCircle2,
  Timer,
  Inbox,
  Mail,
  Search,
  UserPlus,
  Info,
} from "lucide-react"

import { brand, colorRoles, typeScale, spacing, radii } from "@/lib/design-tokens"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger, SheetClose } from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Kbd } from "@/components/ui/kbd"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"

import { PageHeader, Section, StatCard, Field, UserAvatar, AvatarStack, SegmentedBar, Sparkline } from "@/components/patterns/primitives"
import { EmptyState, ConfirmDialog, TableSkeleton, CardSkeleton, ChartSkeleton } from "@/components/patterns/feedback"
import {
  StatusDot,
  RunStatusBadge,
  DefectStatusBadge,
  SeverityBadge,
  PriorityLabel,
  AutomationLabel,
  HealthBadge,
  EntityKey,
  priorityOrder,
} from "@/components/patterns/status"
import { DataTable, SortableHeader, selectColumn, facetFilter, TableHint } from "@/components/data-table/data-table"
import { testCases, users, userById, type TestCase } from "@/mocks/data"
import { cn } from "@/lib/utils"

const toc = [
  ["foundations", "Colors"],
  ["typography", "Typography"],
  ["spacing", "Spacing & radius"],
  ["buttons", "Buttons"],
  ["forms", "Forms"],
  ["badges", "Badges & status"],
  ["cards", "Cards"],
  ["tables", "Data table"],
  ["overlays", "Modals & drawers"],
  ["menus", "Menus & tooltips"],
  ["toasts", "Toasts"],
  ["loading", "Loading"],
  ["empty", "Empty states"],
] as const

/** Specimen buttons confirm the click so every visible control responds. */
const specimen = (label: string) => () => toast(`${label} button`, { description: "Specimen only. Real actions live on product pages." })

function Demo({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
      {title && <div className="border-b border-border px-4 py-2.5 text-caption font-medium text-muted-foreground">{title}</div>}
      <div className={cn("flex flex-wrap items-center gap-3 p-5", className)}>{children}</div>
    </div>
  )
}

// ---------------------------------------------------------------- table demo
const columns: ColumnDef<TestCase, unknown>[] = [
  selectColumn<TestCase>(),
  {
    accessorKey: "key",
    meta: { label: "ID" },
    header: ({ column }) => <SortableHeader column={column} title="ID" />,
    cell: ({ row }) => <EntityKey>{row.original.key}</EntityKey>,
    size: 110,
  },
  {
    accessorKey: "title",
    meta: { label: "Title" },
    header: ({ column }) => <SortableHeader column={column} title="Title" />,
    cell: ({ row }) => <span className="line-clamp-1 font-medium text-foreground">{row.original.title}</span>,
  },
  {
    accessorKey: "priority",
    meta: { label: "Priority" },
    header: ({ column }) => <SortableHeader column={column} title="Priority" />,
    cell: ({ row }) => <PriorityLabel priority={row.original.priority} />,
    sortingFn: (a, b) => priorityOrder[a.original.priority] - priorityOrder[b.original.priority],
    filterFn: facetFilter,
  },
  {
    accessorKey: "lastRun",
    meta: { label: "Last run" },
    header: ({ column }) => <SortableHeader column={column} title="Last run" />,
    cell: ({ row }) => <RunStatusBadge status={row.original.lastRun} />,
    filterFn: facetFilter,
  },
  {
    accessorKey: "automation",
    meta: { label: "Automation" },
    header: "Automation",
    cell: ({ row }) => <AutomationLabel value={row.original.automation} />,
  },
  {
    accessorKey: "owner",
    meta: { label: "Owner" },
    header: "Owner",
    cell: ({ row }) => <UserAvatar user={userById(row.original.owner)} showName />,
  },
]

export function DesignSystemShowcase() {
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [loadingBtn, setLoadingBtn] = React.useState(false)
  const [showDensity, setShowDensity] = React.useState(true)

  return (
    <div className="grid gap-10 xl:grid-cols-[1fr_200px]">
      <div className="flex min-w-0 flex-col gap-14">
        <PageHeader
          eyebrow="Foundations · v1.0"
          title="BugSense Design System"
          description={`${brand.tagline} One set of tokens and components used by every BugSense screen, in dark and light mode.`}
          actions={
            <>
              <Button variant="outline" onClick={() => toast.success("Token file path copied", { description: "src/app/globals.css" })}>
                <Copy /> Copy token path
              </Button>
              <Button onClick={() => toast("Figma library export is planned for a later phase")}>
                <Download /> Export
              </Button>
            </>
          }
          className="pb-0"
        />

        {/* -------------------------------------------------- Colors */}
        <Section id="foundations" title="Color tokens" description="Semantic roles map to CSS variables. Never use raw hex in components.">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {colorRoles.map((c) => (
              <div key={c.token} className="overflow-hidden rounded-xl border border-border bg-card">
                <div className={cn("h-16 border-b border-border", c.cls)} />
                <div className="flex flex-col gap-0.5 p-3">
                  <span className="font-mono text-caption text-foreground">--{c.token}</span>
                  <span className="text-caption text-muted-foreground">{c.use}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-5">
            {[
              ["Background", "bg-background"],
              ["Sidebar", "bg-sidebar"],
              ["Card", "bg-card"],
              ["Elevated", "bg-elevated"],
              ["Popover", "bg-popover"],
            ].map(([n, cls], i) => (
              <div key={n} className={cn("flex h-20 items-end rounded-xl border border-border p-3 text-caption text-muted-foreground", cls)} style={{ boxShadow: i > 2 ? "var(--elev-popover)" : undefined }}>
                {n}
              </div>
            ))}
          </div>
        </Section>

        {/* -------------------------------------------------- Typography */}
        <Section id="typography" title="Typography" description="Geist for headings, Inter for interface text, JetBrains Mono for IDs, code and numbers that align.">
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {typeScale.map((t) => (
              <div key={t.name} className="grid items-baseline gap-2 px-5 py-4 sm:grid-cols-[140px_1fr_160px]">
                <span className="font-mono text-caption text-muted-foreground">{t.name}</span>
                <span className={cn(t.cls, "truncate text-foreground")}>
                  {t.name === "mono" ? "PAY-TC-204 · req_9f2a71c" : t.name === "micro" ? "Section label" : "Detect regressions before release"}
                </span>
                <span className="text-caption text-subtle-foreground sm:text-right">
                  {t.size} · {t.weight} · {t.use}
                </span>
              </div>
            ))}
          </div>
        </Section>

        {/* -------------------------------------------------- Spacing & radius */}
        <Section id="spacing" title="Spacing & radius" description="4px base grid. Radius grows with surface size.">
          <div className="grid gap-4 lg:grid-cols-2">
            <Demo title="Spacing scale" className="flex-col items-stretch gap-2">
              {spacing.map((s) => (
                <div key={s.token} className="flex items-center gap-3">
                  <span className="w-10 font-mono text-caption text-muted-foreground">{s.token}</span>
                  <span className="h-3 rounded-xs bg-primary/70" style={{ width: s.px * 2 }} />
                  <span className="text-caption text-muted-foreground">
                    {s.px}px · {s.use}
                  </span>
                </div>
              ))}
            </Demo>
            <Demo title="Radius scale" className="grid grid-cols-4 gap-4">
              {radii.map((r) => (
                <div key={r.token} className="flex flex-col items-center gap-2 text-center">
                  <div className="size-14 border border-border-strong bg-elevated" style={{ borderRadius: Math.min(r.px, 28) }} />
                  <span className="font-mono text-caption text-foreground">{r.token}</span>
                  <span className="text-[11px] leading-tight text-muted-foreground">{r.use}</span>
                </div>
              ))}
            </Demo>
          </div>
        </Section>

        {/* -------------------------------------------------- Buttons */}
        <Section id="buttons" title="Buttons" description="One primary action per view. Soft is reserved for AI actions.">
          <div className="grid gap-4">
            <Demo title="Variants">
              <Button onClick={specimen("Default")}><Plus /> New test case</Button>
              <Button variant="secondary" onClick={specimen("Secondary")}>Secondary</Button>
              <Button variant="outline" onClick={specimen("Outline")}><Settings2 /> Outline</Button>
              <Button variant="ghost" onClick={specimen("Ghost")}>Ghost</Button>
              <Button variant="soft" onClick={specimen("Soft")}><Sparkles /> Generate with AI</Button>
              <Button variant="destructive" onClick={specimen("Destructive")}><Trash2 /> Delete</Button>
              <Button variant="destructive-soft" onClick={specimen("Destructive soft")}>Archive</Button>
              <Button variant="link" onClick={specimen("Link")}>Link action</Button>
            </Demo>
            <Demo title="Sizes & states">
              <Button size="xs" onClick={specimen("Extra small")}>Extra small</Button>
              <Button size="sm" onClick={specimen("Small")}>Small</Button>
              <Button onClick={specimen("Default size")}>Default</Button>
              <Button size="lg" onClick={specimen("Large")}>Large</Button>
              <Button size="icon" variant="outline" aria-label="Run" onClick={specimen("Icon")}><Play /></Button>
              <Button size="icon-sm" variant="ghost" aria-label="More" onClick={specimen("Small icon")}><MoreHorizontal /></Button>
              <Button
                loading={loadingBtn}
                onClick={() => {
                  setLoadingBtn(true)
                  setTimeout(() => {
                    setLoadingBtn(false)
                    toast.success("Run started")
                  }, 1400)
                }}
              >
                {loadingBtn ? "Starting…" : "Click to load"}
              </Button>
              <Button disabled>Disabled</Button>
            </Demo>
          </div>
        </Section>

        {/* -------------------------------------------------- Forms */}
        <Section id="forms" title="Form components" description="Every field gets a label, optional hint and an error slot announced to screen readers.">
          <div className="grid gap-4 lg:grid-cols-2">
            <Demo className="grid gap-4">
              <Field label="Test case title" htmlFor="ds-title" required hint="Start with the behaviour, not the screen.">
                <Input id="ds-title" placeholder="Refund exceeding captured amount is rejected" />
              </Field>
              <Field label="Search" htmlFor="ds-search">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input id="ds-search" className="pl-8" placeholder="Search test cases…" />
                </div>
              </Field>
              <Field label="Webhook URL" htmlFor="ds-err" error="Must be an https:// URL">
                <Input id="ds-err" aria-invalid defaultValue="http://hooks.acme.dev" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Priority" htmlFor="ds-pri">
                  <Select defaultValue="high">
                    <SelectTrigger id="ds-pri" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["critical", "high", "medium", "low"] as const).map((p) => (
                        <SelectItem key={p} value={p}>
                          <PriorityLabel priority={p} />
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Environment" htmlFor="ds-env" optional>
                  <Input id="ds-env" placeholder="Staging" />
                </Field>
              </div>
              <Field label="Preconditions" htmlFor="ds-pre">
                <Textarea id="ds-pre" placeholder="User is signed in as a merchant admin…" />
              </Field>
            </Demo>
            <Demo className="grid gap-5 content-start">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label htmlFor="ds-sw1" className="text-body-sm font-medium">AI duplicate detection</Label>
                  <p className="text-caption text-muted-foreground">Flag similar defects before triage.</p>
                </div>
                <Switch id="ds-sw1" defaultChecked />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <Label htmlFor="ds-sw2" className="text-body-sm font-medium">Compact density</Label>
                  <p className="text-caption text-muted-foreground">Tighter rows in tables.</p>
                </div>
                <Switch id="ds-sw2" checked={showDensity} onCheckedChange={setShowDensity} />
              </div>
              <div className="h-px bg-border" />
              <div className="grid gap-2.5">
                <span className="text-body-sm font-medium">Case types</span>
                {["Functional", "Negative", "Boundary", "Security"].map((t, i) => (
                  <label key={t} className="flex items-center gap-2.5 text-body-sm">
                    <Checkbox defaultChecked={i < 2} /> {t}
                  </label>
                ))}
              </div>
              <div className="h-px bg-border" />
              <div className="grid gap-2.5">
                <span className="text-body-sm font-medium">Generation depth</span>
                <RadioGroup defaultValue="standard" className="grid gap-2">
                  {[
                    ["smoke", "Smoke", "3–5 cases, happy paths only"],
                    ["standard", "Standard", "8–15 cases with negatives"],
                    ["thorough", "Thorough", "20+ cases incl. boundaries"],
                  ].map(([v, l, d]) => (
                    <label key={v} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border p-3 text-body-sm transition-colors hover:border-border-strong has-[[data-state=checked]]:border-primary/60 has-[[data-state=checked]]:bg-primary/[0.05]">
                      <RadioGroupItem value={v} className="mt-0.5" />
                      <span>
                        <span className="font-medium text-foreground">{l}</span>
                        <span className="block text-caption text-muted-foreground">{d}</span>
                      </span>
                    </label>
                  ))}
                </RadioGroup>
              </div>
            </Demo>
          </div>
        </Section>

        {/* -------------------------------------------------- Badges */}
        <Section id="badges" title="Badges & status indicators" description="Status always pairs colour with an icon or label, never colour alone.">
          <div className="grid gap-4">
            <Demo title="Badge tones">
              <Badge variant="default">AI generated</Badge>
              <Badge variant="neutral">Draft</Badge>
              <Badge variant="outline">v4.12</Badge>
              <Badge variant="info">In review</Badge>
              <Badge variant="success">Ready</Badge>
              <Badge variant="warning">Flaky</Badge>
              <Badge variant="danger">Release blocker</Badge>
              <Badge variant="solid">New</Badge>
              <Badge variant="success" shape="pill" dot>Operational</Badge>
            </Demo>
            <div className="grid gap-4 lg:grid-cols-2">
              <Demo title="Run status">
                {(["passed", "failed", "blocked", "skipped", "untested", "in_progress"] as const).map((s) => (
                  <RunStatusBadge key={s} status={s} />
                ))}
              </Demo>
              <Demo title="Defect workflow">
                {(["new", "triaged", "in_progress", "in_review", "resolved", "closed", "reopened"] as const).map((s) => (
                  <DefectStatusBadge key={s} status={s} />
                ))}
              </Demo>
              <Demo title="Severity & priority">
                {(["critical", "major", "minor", "trivial"] as const).map((s) => (
                  <SeverityBadge key={s} severity={s} />
                ))}
                <span className="h-5 w-px bg-border" />
                {(["critical", "high", "medium", "low"] as const).map((p) => (
                  <PriorityLabel key={p} priority={p} />
                ))}
              </Demo>
              <Demo title="Health, dots, avatars">
                <HealthBadge health="healthy" />
                <HealthBadge health="at_risk" />
                <HealthBadge health="critical" />
                <span className="inline-flex items-center gap-2 text-body-sm"><StatusDot tone="success" pulse /> Live</span>
                <AvatarStack users={users.slice(0, 6)} />
                <Kbd>⌘</Kbd><Kbd>K</Kbd>
              </Demo>
            </div>
          </div>
        </Section>

        {/* -------------------------------------------------- Cards */}
        <Section id="cards" title="Cards" description="KPI cards, content cards and interactive cards share one surface and border.">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard index={0} label="Pass rate" value="91.4%" delta={2.1} icon={CheckCircle2} color="var(--success)" series={[86, 88, 87, 89, 90, 89, 91.4]} />
            <StatCard index={1} label="Tests executed" value="4,182" delta={12.4} icon={Play} color="var(--primary)" series={[3100, 3300, 3550, 3420, 3800, 3950, 4182]} />
            <StatCard index={2} label="Open defects" value="119" delta={-8.3} invertDelta icon={Bug} color="var(--danger)" series={[140, 138, 131, 129, 125, 122, 119]} />
            <StatCard index={3} label="Requirement coverage" value="78%" delta={4} icon={Target} color="var(--info)" series={[70, 71, 73, 74, 75, 77, 78]} />
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Payments v4.12 release</CardTitle>
                <CardDescription>186 cases · ends in 4 days</CardDescription>
                <CardAction>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label="Plan actions"><MoreHorizontal /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => toast("Opening plan")}><Pencil /> Edit</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => toast.success("Plan duplicated")}><Copy /> Duplicate</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </CardAction>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <SegmentedBar
                  segments={[
                    { label: "Passed", value: 128, color: "var(--success)" },
                    { label: "Failed", value: 9, color: "var(--danger)" },
                    { label: "Blocked", value: 4, color: "var(--warning)" },
                    { label: "Untested", value: 45, color: "var(--border-strong)" },
                  ]}
                />
                <div className="flex justify-between text-caption text-muted-foreground">
                  <span>76% complete</span>
                  <AvatarStack users={users.slice(0, 4)} size="xs" />
                </div>
              </CardContent>
              <CardFooter className="justify-between">
                <Badge variant="info" dot>Active</Badge>
                <Button size="xs" variant="outline" onClick={() => toast("Resuming execution")}>Continue <Play /></Button>
              </CardFooter>
            </Card>
            <Card className="relative overflow-hidden">
              <div className="pointer-events-none absolute inset-0 bg-brand-glow" />
              <CardHeader className="relative">
                <CardTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" /> AI insight</CardTitle>
                <CardDescription>Generated 12 minutes ago</CardDescription>
              </CardHeader>
              <CardContent className="relative text-body-sm text-foreground/90">
                Refund flows changed in 3 merged PRs this week but only 61% of refund cases ran. Add <span className="font-mono text-primary">PAY-TC-201</span> and 6 related cases to tonight’s regression.
              </CardContent>
              <CardFooter className="relative gap-2">
                <Button size="xs" variant="soft" onClick={() => toast.success("6 cases added to regression")}>Add to regression</Button>
                <Button size="xs" variant="ghost" onClick={() => toast("Insight dismissed")}>Dismiss</Button>
              </CardFooter>
            </Card>
            <Card size="sm" className="justify-between">
              <CardHeader>
                <CardTitle>Interactive card</CardTitle>
                <CardDescription>Hover lifts the border, focus shows the ring.</CardDescription>
              </CardHeader>
              <CardContent>
                <button className="flex w-full items-center gap-3 rounded-lg border border-border bg-elevated/50 p-3 text-left outline-none transition-all hover:-translate-y-px hover:border-border-strong focus-visible:ring-2 focus-visible:ring-ring/60" onClick={() => toast("Card selected")}>
                  <span className="grid size-8 place-items-center rounded-md bg-primary/12 text-primary"><FlaskConical className="size-4" /></span>
                  <span className="flex-1">
                    <span className="block text-body-sm font-medium">Test Cases</span>
                    <span className="text-caption text-muted-foreground">1,623 across 5 projects</span>
                  </span>
                  <Sparkline data={[3, 5, 4, 7, 6, 9, 11]} className="w-16" height={24} />
                </button>
              </CardContent>
            </Card>
          </div>
        </Section>

        {/* -------------------------------------------------- Data table */}
        <Section id="tables" title="Data table" description="TanStack Table with search, faceted filters, sorting, column visibility, selection, bulk actions and pagination." actions={<TableHint />}>
          <DataTable
            columns={columns}
            data={testCases}
            dense={showDensity}
            getRowId={(r) => r.key}
            searchPlaceholder="Search test cases…"
            facets={[
              {
                columnId: "priority",
                title: "Priority",
                options: (["critical", "high", "medium", "low"] as const).map((p) => ({ value: p, label: p[0].toUpperCase() + p.slice(1) })),
              },
              {
                columnId: "lastRun",
                title: "Status",
                options: (["passed", "failed", "blocked", "skipped", "untested"] as const).map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) })),
              },
            ]}
            onRowClick={(r) => toast(r.key, { description: r.title })}
            bulkActions={[
              { label: "Run", icon: Play, onClick: (rows, clear) => { toast.success(`Queued ${rows.length} cases`); clear() } },
              { label: "Archive", icon: Archive, onClick: (rows, clear) => { toast(`Archived ${rows.length} cases`); clear() } },
              { label: "Delete", icon: Trash2, destructive: true, onClick: () => setConfirmOpen(true) },
            ]}
            pageSize={8}
          />
        </Section>

        {/* -------------------------------------------------- Overlays */}
        <Section id="overlays" title="Modals & drawers" description="Dialogs for focused decisions, drawers for viewing or editing an entity without leaving the list.">
          <Demo>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline"><UserPlus /> Invite teammate</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Invite to Acme Payments</DialogTitle>
                  <DialogDescription>They’ll get an email with a link to join this workspace.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-4">
                  <Field label="Email" htmlFor="inv-email" required>
                    <Input id="inv-email" type="email" placeholder="name@company.com" />
                  </Field>
                  <Field label="Role" htmlFor="inv-role">
                    <Select defaultValue="qa">
                      <SelectTrigger id="inv-role" className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="qa">QA Engineer</SelectItem>
                        <SelectItem value="lead">QA Lead</SelectItem>
                        <SelectItem value="dev">Developer</SelectItem>
                        <SelectItem value="viewer">Viewer</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
                <DialogFooter>
                  <DialogTrigger asChild><Button variant="outline">Cancel</Button></DialogTrigger>
                  <DialogTrigger asChild>
                    <Button onClick={() => toast.success("Invitation sent")}><Mail /> Send invite</Button>
                  </DialogTrigger>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline"><Bug /> Open defect drawer</Button>
              </SheetTrigger>
              <SheetContent className="sm:max-w-lg">
                <SheetHeader>
                  <div className="flex items-center gap-2"><EntityKey>PAY-D-30</EntityKey><SeverityBadge severity="critical" /></div>
                  <SheetTitle>Partial refund double-counts fees in merchant ledger</SheetTitle>
                  <SheetDescription>Reported by Maya Chen · 2 days ago</SheetDescription>
                </SheetHeader>
                <div className="flex flex-col gap-5 overflow-y-auto px-5">
                  <div className="grid grid-cols-2 gap-4 text-body-sm">
                    <div><div className="text-caption text-muted-foreground">Status</div><DefectStatusBadge status="in_progress" /></div>
                    <div><div className="text-caption text-muted-foreground">Assignee</div><UserAvatar user={users[2]} showName /></div>
                    <div><div className="text-caption text-muted-foreground">Environment</div>Staging</div>
                    <div><div className="text-caption text-muted-foreground">Linked case</div><EntityKey>PAY-TC-200</EntityKey></div>
                  </div>
                  <div className="rounded-lg border border-border bg-elevated/40 p-3 font-mono text-caption leading-relaxed text-muted-foreground">
                    POST /v1/refunds → 200 · fee_amount: 1.45 (expected 0.73)<br />request_id: req_9f2a71c
                  </div>
                </div>
                <SheetFooter>
                  <SheetClose asChild><Button variant="outline">Close</Button></SheetClose>
                  <SheetClose asChild><Button onClick={() => toast.success("Moved to In review")}>Move to review</Button></SheetClose>
                </SheetFooter>
              </SheetContent>
            </Sheet>

            <Button variant="destructive-soft" onClick={() => setConfirmOpen(true)}><Trash2 /> Confirmation dialog</Button>
            <ConfirmDialog
              open={confirmOpen}
              onOpenChange={setConfirmOpen}
              destructive
              title="Delete 3 test cases?"
              description="Run history stays in reports, but the cases and their versions are removed from the repository."
              typeToConfirm="delete"
              confirmLabel="Delete cases"
              onConfirm={async () => {
                await new Promise((r) => setTimeout(r, 700))
                toast.success("3 test cases deleted", { action: { label: "Undo", onClick: () => toast("Restored") } })
              }}
            />
          </Demo>
        </Section>

        {/* -------------------------------------------------- Menus */}
        <Section id="menus" title="Dropdown menus & tooltips">
          <Demo>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline"><MoreHorizontal /> Actions</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56">
                <DropdownMenuLabel>Test case</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => toast("Edit")}><Pencil /> Edit <DropdownMenuShortcut>E</DropdownMenuShortcut></DropdownMenuItem>
                <DropdownMenuItem onSelect={() => toast.success("Duplicated")}><Copy /> Duplicate <DropdownMenuShortcut>⌘D</DropdownMenuShortcut></DropdownMenuItem>
                <DropdownMenuItem onSelect={() => toast.success("Link copied")}><Share2 /> Copy link</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem checked onSelect={(e) => e.preventDefault()}>Regression candidate</DropdownMenuCheckboxItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => setConfirmOpen(true)}><Trash2 /> Delete <DropdownMenuShortcut>⌫</DropdownMenuShortcut></DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {[
              ["Run now", Play, "R"],
              ["Generate with AI", Sparkles, "G A"],
              ["About this metric", Info, undefined],
            ].map(([label, Icon, k]) => {
              const I = Icon as typeof Play
              return (
                <Tooltip key={label as string}>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="icon" aria-label={label as string} onClick={specimen(label as string)}><I /></Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {label as string}
                    {k && (k as string).split(" ").map((x) => <Kbd key={x}>{x}</Kbd>)}
                  </TooltipContent>
                </Tooltip>
              )
            })}
          </Demo>
        </Section>

        {/* -------------------------------------------------- Toasts */}
        <Section id="toasts" title="Toast notifications" description="Bottom-right, auto-dismiss after 4s, with optional action. Use for outcomes of user actions and background jobs.">
          <Demo>
            <Button variant="outline" onClick={() => toast.success("Test run completed", { description: "61 passed · 3 failed · 1 blocked" })}>Success</Button>
            <Button variant="outline" onClick={() => toast.error("Couldn’t sync with Jira", { description: "Token expired. Reconnect in Integrations.", action: { label: "Reconnect", onClick: () => toast("Opening Integrations") } })}>Error</Button>
            <Button variant="outline" onClick={() => toast.warning("3 cases are flaky", { description: "Failed in 2 of the last 5 runs." })}>Warning</Button>
            <Button variant="outline" onClick={() => toast.info("Jira import started")}>Info</Button>
            <Button
              variant="soft"
              onClick={() =>
                toast.promise(new Promise((r) => setTimeout(r, 2200)), {
                  loading: "Generating test cases from PAY-R-103…",
                  success: "18 test cases ready for review",
                  error: "Generation failed",
                })
              }
            >
              <Sparkles /> AI job (promise)
            </Button>
          </Demo>
        </Section>

        {/* -------------------------------------------------- Loading */}
        <Section id="loading" title="Loading skeletons" description="Match the shape of the content they replace. Shimmer respects reduced motion.">
          <div className="grid gap-4 lg:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="size-8 rounded-full" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    <Skeleton className="h-3 w-3/4" />
                    <Skeleton className="h-2.5 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <TableSkeleton rows={4} />
            <ChartSkeleton className="h-auto" />
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-border bg-card p-4">
            <Timer className="size-4 text-muted-foreground" />
            <span className="text-body-sm text-muted-foreground">Determinate progress</span>
            <Progress value={64} className="h-1.5 flex-1" />
            <span className="font-mono text-caption text-muted-foreground">64%</span>
          </div>
        </Section>

        {/* -------------------------------------------------- Empty states */}
        <Section id="empty" title="Empty states" description="Explain what belongs here and offer the next step, including the AI path.">
          <div className="grid gap-4 lg:grid-cols-2">
            <EmptyState
              icon={FlaskConical}
              title="No test cases yet"
              description="Write your first case, import a CSV, or let AI draft cases from a requirement."
              primaryAction={<Button size="sm" variant="soft" onClick={() => toast("Opening AI Studio")}><Sparkles /> Generate with AI</Button>}
              secondaryAction={<Button size="sm" variant="outline" onClick={() => toast("Import wizard")}>Import CSV</Button>}
            />
            <EmptyState
              icon={Inbox}
              title="Inbox zero"
              description="No new notifications. Mentions, assignments and AI results will show up here."
              primaryAction={<Button size="sm" variant="outline" onClick={() => toast("Notification preferences")}>Notification settings</Button>}
            />
          </div>
        </Section>
      </div>

      {/* TOC */}
      <aside className="hidden xl:block">
        <nav aria-label="On this page" className="sticky top-20 flex flex-col gap-0.5 border-l border-border">
          <span className="mb-2 pl-4 text-micro text-subtle-foreground uppercase">On this page</span>
          {toc.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="-ml-px border-l border-transparent py-1 pl-4 text-body-sm text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground">
              {label}
            </a>
          ))}
        </nav>
      </aside>
    </div>
  )
}
