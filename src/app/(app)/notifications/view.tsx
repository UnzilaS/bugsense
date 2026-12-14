"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "motion/react"
import { toast } from "sonner"
import { BellOff, CheckCheck, Trash2, MailOpen, Mail, Settings2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { PageHeader, UserAvatar } from "@/components/patterns/primitives"
import { EmptyState } from "@/components/patterns/feedback"
import { notificationIcon } from "@/components/shell/notification-center"
import { useNotifications } from "@/hooks/use-notifications"
import { userById, type Notification } from "@/mocks/data"

const filters = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "mention", label: "Mentions" },
  { id: "assignment", label: "Assigned" },
  { id: "defect", label: "Defects" },
  { id: "run", label: "Runs" },
  { id: "ai", label: "AI" },
  { id: "system", label: "System" },
] as const

const NOW = Date.parse("2026-12-14T09:00:00Z")
const bucket = (at: string) => {
  const h = (NOW - Date.parse(at)) / 36e5
  return h < 24 ? "Today" : h < 48 ? "Yesterday" : "Earlier"
}

const prefRows = [
  { id: "mention", label: "Mentions and replies", inApp: true, email: true, slack: true },
  { id: "assignment", label: "Assigned to me", inApp: true, email: true, slack: false },
  { id: "defect", label: "Critical defects", inApp: true, email: false, slack: true },
  { id: "run", label: "Run results", inApp: true, email: false, slack: false },
  { id: "ai", label: "AI generations", inApp: true, email: false, slack: false },
]

export function NotificationsView() {
  const router = useRouter()
  const { items, unread, markRead, markAllRead, remove, restore } = useNotifications()
  const [filter, setFilter] = React.useState<(typeof filters)[number]["id"]>("all")
  const [selected, setSelected] = React.useState<string[]>([])
  const [prefs, setPrefs] = React.useState(prefRows)

  const list = items.filter((n) => filter === "all" || (filter === "unread" ? !n.read : n.type === filter))
  const groups = ["Today", "Yesterday", "Earlier"].map((g) => ({ g, rows: list.filter((n) => bucket(n.at) === g) })).filter((x) => x.rows.length)
  const allChecked = list.length > 0 && list.every((n) => selected.includes(n.id))

  const del = (ids: string[]) => {
    const removed = items.filter((n) => ids.includes(n.id))
    remove(ids)
    setSelected((s) => s.filter((x) => !ids.includes(x)))
    toast(`${ids.length} notification${ids.length > 1 ? "s" : ""} deleted`, { action: { label: "Undo", onClick: () => restore(removed) } })
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notifications"
        description={unread ? `You have ${unread} unread notification${unread > 1 ? "s" : ""}.` : "You're all caught up."}
        className="pb-0"
        actions={<Button size="sm" variant="outline" disabled={!unread} onClick={() => { markAllRead(); toast.success("All notifications marked as read") }}><CheckCheck /> Mark all read</Button>}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter notifications">
            {filters.map((f) => {
              const count = f.id === "all" ? items.length : f.id === "unread" ? unread : items.filter((n) => n.type === f.id).length
              return (
                <button
                  key={f.id}
                  role="tab"
                  aria-selected={filter === f.id}
                  onClick={() => { setFilter(f.id); setSelected([]) }}
                  className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1 text-body-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", filter === f.id ? "border-primary/50 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:border-border-strong hover:text-foreground")}
                >
                  {f.label}
                  <span className="text-caption text-subtle-foreground tabular-nums">{count}</span>
                </button>
              )
            })}
          </div>

          <div className="flex h-10 items-center gap-3 rounded-lg border border-border bg-card px-3">
            <Checkbox aria-label="Select all" checked={allChecked ? true : selected.length ? "indeterminate" : false} onCheckedChange={(v) => setSelected(v ? list.map((n) => n.id) : [])} />
            {selected.length ? (
              <div className="flex items-center gap-1">
                <span className="mr-2 text-body-sm text-muted-foreground">{selected.length} selected</span>
                <Button size="xs" variant="ghost" onClick={() => { selected.forEach((id) => markRead(id, true)); setSelected([]) }}><MailOpen /> Mark read</Button>
                <Button size="xs" variant="ghost" onClick={() => { selected.forEach((id) => markRead(id, false)); setSelected([]) }}><Mail /> Mark unread</Button>
                <Button size="xs" variant="destructive-soft" onClick={() => del(selected)}><Trash2 /> Delete</Button>
              </div>
            ) : (
              <span className="text-body-sm text-subtle-foreground">Select notifications to act on several at once</span>
            )}
          </div>

          {list.length === 0 ? (
            <EmptyState icon={BellOff} title={filter === "unread" ? "No unread notifications" : "Nothing here"} description="New mentions, assignments and run results will show up here." secondaryAction={filter !== "all" ? <Button size="sm" variant="outline" onClick={() => setFilter("all")}>Show all</Button> : undefined} />
          ) : (
            groups.map(({ g, rows }) => (
              <section key={g} aria-label={g}>
                <h2 className="mb-1.5 px-1 text-micro text-subtle-foreground uppercase">{g}</h2>
                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
                  <AnimatePresence initial={false}>
                    {rows.map((n) => (
                      <Row
                        key={n.id}
                        n={n}
                        checked={selected.includes(n.id)}
                        onCheck={(v) => setSelected((s) => (v ? [...s, n.id] : s.filter((x) => x !== n.id)))}
                        onOpen={() => { markRead(n.id); router.push(n.href) }}
                        onToggleRead={() => markRead(n.id, !n.read)}
                        onDelete={() => del([n.id])}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              </section>
            ))
          )}
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Settings2 className="size-4" /> Delivery</CardTitle>
            <CardDescription>Choose where each kind of notification reaches you.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-[1fr_repeat(3,44px)] items-center gap-y-3 text-body-sm">
              <span />
              {["In-app", "Email", "Slack"].map((c) => <span key={c} className="text-center text-caption text-subtle-foreground">{c}</span>)}
              {prefs.map((p, i) => (
                <React.Fragment key={p.id}>
                  <span>{p.label}</span>
                  {(["inApp", "email", "slack"] as const).map((ch) => (
                    <span key={ch} className="flex justify-center">
                      <Switch
                        size="sm"
                        checked={p[ch]}
                        aria-label={`${p.label} via ${ch}`}
                        onCheckedChange={(v) => {
                          setPrefs((s) => s.map((x, j) => (j === i ? { ...x, [ch]: v } : x)))
                          toast.success("Preference saved", { description: `${p.label}: ${ch === "inApp" ? "in-app" : ch} ${v ? "on" : "off"}` })
                        }}
                      />
                    </span>
                  ))}
                </React.Fragment>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function Row({ n, checked, onCheck, onOpen, onToggleRead, onDelete }: { n: Notification; checked: boolean; onCheck: (v: boolean) => void; onOpen: () => void; onToggleRead: () => void; onDelete: () => void }) {
  const meta = notificationIcon[n.type]
  const Icon = meta.icon
  const actor = n.actor ? userById(n.actor) : null
  return (
    <motion.div layout exit={{ opacity: 0, height: 0 }} className={cn("group relative flex items-start gap-3 border-b border-border px-3 py-3 last:border-0 transition-colors hover:bg-accent/40", !n.read && "bg-primary/[0.03]")}>
      <Checkbox className="mt-1.5" checked={checked} onCheckedChange={(v) => onCheck(!!v)} aria-label={`Select ${n.title}`} />
      <span className="relative mt-0.5">
        {actor ? <UserAvatar user={actor} size="md" /> : <span className={cn("grid size-8 place-items-center rounded-lg", meta.cls)}><Icon className="size-4" /></span>}
        {actor && <span className={cn("absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full ring-2 ring-card", meta.cls)}><Icon className="size-2.5" /></span>}
      </span>
      <button onClick={onOpen} className="flex min-w-0 flex-1 flex-col gap-0.5 text-left outline-none focus-visible:underline">
        <span className="flex items-center gap-2">
          <span className={cn("truncate text-body-sm", n.read ? "text-muted-foreground" : "font-medium text-foreground")}>{n.title}</span>
          {!n.read && <Badge variant="default" shape="pill" className="h-4 px-1.5 text-micro">New</Badge>}
        </span>
        <span className="line-clamp-2 text-body-sm text-muted-foreground">{n.body}</span>
        <span className="text-caption text-subtle-foreground">{timeAgo(n.at)}</span>
      </button>
      <div className="flex shrink-0 gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
        <Tooltip>
          <TooltipTrigger asChild><Button size="icon-sm" variant="ghost" onClick={onToggleRead} aria-label={n.read ? "Mark as unread" : "Mark as read"}>{n.read ? <Mail /> : <MailOpen />}</Button></TooltipTrigger>
          <TooltipContent>{n.read ? "Mark as unread" : "Mark as read"}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild><Button size="icon-sm" variant="ghost" onClick={onDelete} aria-label="Delete notification"><Trash2 /></Button></TooltipTrigger>
          <TooltipContent>Delete</TooltipContent>
        </Tooltip>
      </div>
    </motion.div>
  )
}
