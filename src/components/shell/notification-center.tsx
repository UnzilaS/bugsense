"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "motion/react"
import { Bell, AtSign, Sparkles, PlayCircle, Bug, UserPlus, Settings2, CheckCheck, Inbox } from "lucide-react"

import { cn } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Kbd } from "@/components/ui/kbd"
import { useNotifications } from "@/hooks/use-notifications"
import { useShell } from "./shell-provider"
import type { AppNotification as Notification } from "@/hooks/use-notifications"

export const notificationIcon = {
  mention: { icon: AtSign, cls: "text-info bg-info/12" },
  assignment: { icon: UserPlus, cls: "text-primary bg-primary/12" },
  defect: { icon: Bug, cls: "text-danger bg-danger/12" },
  ai: { icon: Sparkles, cls: "text-primary bg-primary/12" },
  run: { icon: PlayCircle, cls: "text-success bg-success/12" },
  system: { icon: Settings2, cls: "text-muted-foreground bg-muted" },
} as const

export function NotificationRow({ n, onOpen, className }: { n: Notification; onOpen?: () => void; className?: string }) {
  const meta = notificationIcon[n.type]
  const Icon = meta.icon
  return (
    <Link
      href={n.href}
      onClick={onOpen}
      className={cn(
        "group relative flex gap-3 rounded-lg px-3 py-2.5 outline-none transition-colors hover:bg-accent focus-visible:bg-accent",
        className
      )}
    >
      <span className={cn("mt-0.5 grid size-7 shrink-0 place-items-center rounded-md", meta.cls)}>
        <Icon className="size-3.5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <span className={cn("truncate text-body-sm", n.read ? "text-muted-foreground" : "font-medium text-foreground")}>{n.title}</span>
          <span className="ml-auto shrink-0 text-caption text-subtle-foreground">{timeAgo(n.at)}</span>
        </span>
        <span className="line-clamp-2 text-caption text-muted-foreground">{n.body}</span>
      </span>
      {!n.read && <span className="absolute top-3.5 left-1 size-1.5 rounded-full bg-primary" aria-label="Unread" />}
    </Link>
  )
}

export function NotificationCenter() {
  const { notificationsOpen, setNotificationsOpen } = useShell()
  const { items, unread, markRead, markAllRead } = useNotifications()
  const [tab, setTab] = React.useState<"all" | "unread" | "mentions">("all")
  const router = useRouter()

  const filtered = items.filter((n) => (tab === "unread" ? !n.read : tab === "mentions" ? n.type === "mention" : true))

  return (
    <Popover open={notificationsOpen} onOpenChange={setNotificationsOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications, ${unread} unread`}>
              <Bell />
              <AnimatePresence>
                {unread > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    className="absolute top-1 right-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-primary px-1 text-[9px] font-semibold text-primary-foreground tabular-nums ring-2 ring-background"
                  >
                    {unread}
                  </motion.span>
                )}
              </AnimatePresence>
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>
          Notifications <Kbd>N</Kbd>
        </TooltipContent>
      </Tooltip>
      <PopoverContent align="end" sideOffset={8} className="w-[400px] max-w-[calc(100vw-1rem)] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-heading-4">Notifications</h2>
            {unread > 0 && <span className="rounded-sm bg-primary/15 px-1.5 text-micro text-primary">{unread} new</span>}
          </div>
          <Button variant="ghost" size="xs" onClick={markAllRead} disabled={!unread}>
            <CheckCheck /> Mark all read
          </Button>
        </div>
        <div className="flex gap-1 border-b border-border px-3 py-2" role="tablist" aria-label="Filter notifications">
          {(["all", "unread", "mentions"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                "relative rounded-md px-2.5 py-1 text-caption font-medium capitalize text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
                tab === t && "text-foreground"
              )}
            >
              {tab === t && <motion.span layoutId="notif-tab" className="absolute inset-0 rounded-md bg-accent" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
              <span className="relative">{t}</span>
            </button>
          ))}
        </div>
        <div className="max-h-[420px] overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <Inbox className="size-5 text-subtle-foreground" />
              <p className="text-body-sm text-foreground">You’re all caught up</p>
              <p className="text-caption text-muted-foreground">New mentions, runs and AI results show up here.</p>
            </div>
          ) : (
            filtered.slice(0, 8).map((n) => (
              <NotificationRow
                key={n.id}
                n={n}
                onOpen={() => {
                  markRead(n.id)
                  setNotificationsOpen(false)
                }}
              />
            ))
          )}
        </div>
        <div className="border-t border-border p-1.5">
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={() => {
              setNotificationsOpen(false)
              router.push("/notifications")
            }}
          >
            View all notifications
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
