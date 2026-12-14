"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { motion, AnimatePresence } from "motion/react"
import { ChevronsUpDown, PanelLeftClose, PanelLeftOpen, Plus, Check, Sparkles } from "lucide-react"

import { cn } from "@/lib/utils"
import { LogoMark } from "@/components/brand/logo"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
import { navGroups, type NavItem } from "./nav-config"
import { useShell } from "./shell-provider"
import { orgRoleLabel, useWorkspace, colorFor } from "./workspace"
import { toast } from "sonner"

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/")
}

function NavLink({ item, collapsed, onNavigate }: { item: NavItem; collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname()
  const active = isActive(pathname, item.href)
  const Icon = item.icon

  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group/nav relative flex h-8 items-center gap-2.5 rounded-md px-2 text-body-sm font-medium text-sidebar-foreground/80 outline-none transition-colors",
        "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring/60",
        active && "bg-sidebar-accent text-sidebar-accent-foreground",
        collapsed && "justify-center px-0"
      )}
    >
      {active && (
        <motion.span
          layoutId="nav-active"
          className="absolute inset-y-1.5 -left-2 w-[3px] rounded-r-full bg-primary"
          transition={{ type: "spring", stiffness: 500, damping: 38 }}
        />
      )}
      <Icon
        className={cn(
          "size-4 shrink-0 text-muted-foreground transition-colors group-hover/nav:text-foreground",
          active && "text-primary group-hover/nav:text-primary"
        )}
      />
      {!collapsed && (
        <>
          <span className="truncate">{item.title}</span>
          {item.badge && (
            <span className="ml-auto rounded-sm bg-primary/15 px-1.5 text-micro text-primary tabular-nums">
              {item.badge}
            </span>
          )}
        </>
      )}
    </Link>
  )

  if (!collapsed) return link
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" className="flex items-center gap-2">
        {item.title}
        {item.shortcut && (
          <span className="flex gap-0.5">
            <Kbd>{item.shortcut[0].toUpperCase()}</Kbd>
            <Kbd>{item.shortcut[1].toUpperCase()}</Kbd>
          </span>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

function WorkspaceSwitcher({ collapsed }: { collapsed: boolean }) {
  const { org, organizations, role } = useWorkspace()
  const router = useRouter()
  const switchTo = (slug: string, name: string) => {
    setOrgCookie(slug)
    toast.success(`Switched to ${name}`)
    router.push("/dashboard")
    router.refresh()
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className={cn(
            "flex h-10 w-full items-center gap-2.5 rounded-md px-1.5 text-left outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring/60",
            collapsed && "justify-center px-0"
          )}
          aria-label="Switch workspace"
        >
          <LogoMark className="size-7 shrink-0" />
          {!collapsed && (
            <>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-body-sm font-semibold text-foreground">{org.name}</span>
                <span className="truncate text-caption text-muted-foreground">{orgRoleLabel[role]}</span>
              </span>
              <ChevronsUpDown className="ml-auto size-3.5 text-muted-foreground" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side={collapsed ? "right" : "bottom"} className="w-60">
        <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
        {organizations.map((w) => (
          <DropdownMenuItem key={w.id} onSelect={() => w.id !== org.id && switchTo(w.slug, w.name)}>
            <span className="size-4 rounded-[5px]" style={{ background: colorFor(w.id) }} />
            <span className="flex-1 truncate">{w.name}</span>
            {org.id === w.id ? <Check className="size-3.5" /> : <DropdownMenuShortcut>{orgRoleLabel[w.role]}</DropdownMenuShortcut>}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => toast("New workspaces are created when you sign up with Clerk", { description: "Organization creation lands with the Clerk sign-in flow." })}>
          <Plus /> Create workspace
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
/** The server picks the organization from this cookie (see server/auth/session.ts). */
function setOrgCookie(slug: string) {
  document.cookie = `x-bugsense-org=${encodeURIComponent(slug)}; path=/; max-age=31536000; samesite=lax`
}

export function SidebarNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {navGroups.map((group) => (
        <div key={group.label} className="flex flex-col gap-0.5">
          {collapsed ? (
            <div className="mx-auto mb-1 h-px w-5 bg-sidebar-border first:hidden" />
          ) : (
            <div className="mb-1 px-2 text-micro text-subtle-foreground uppercase">{group.label}</div>
          )}
          {group.items.map((item) => (
            <NavLink key={item.href} item={item} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>
      ))}
    </nav>
  )
}

function UsageCard() {
  const { aiCredits } = useWorkspace()
  if (!aiCredits) return null
  const pct = aiCredits.limit ? Math.min(100, (aiCredits.used / aiCredits.limit) * 100) : 0
  const fmt = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1)}k` : String(n))
  return (
    <div className="rounded-lg border border-sidebar-border bg-card/60 p-3">
      <div className="flex items-center gap-1.5 text-caption font-medium text-foreground">
        <Sparkles className="size-3.5 text-primary" /> AI credits
        <span className="ml-auto text-muted-foreground tabular-nums">
          {fmt(aiCredits.used)} / {aiCredits.limit ? fmt(aiCredits.limit) : "∞"}
        </span>
      </div>
      <Progress value={pct} className="mt-2 h-1" />
      <Link
        href="/settings/subscription"
        className="mt-2 inline-block text-caption text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        Manage plan
      </Link>
    </div>
  )
}
export function AppSidebar() {
  const { collapsed, toggleSidebar } = useShell()

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 56 : 240 }}
      transition={{ type: "spring", stiffness: 420, damping: 40 }}
      className="sticky top-0 z-30 hidden h-dvh shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex"
      aria-label="Sidebar"
    >
      <div className={cn("flex h-(--spacing-topbar) items-center border-b border-sidebar-border px-2.5", collapsed && "px-2")}>
        <WorkspaceSwitcher collapsed={collapsed} />
      </div>

      <div className={cn("flex-1 overflow-x-hidden overflow-y-auto px-2.5 py-4", collapsed && "px-2")}>
        <SidebarNav collapsed={collapsed} />
      </div>

      <div className={cn("flex flex-col gap-2 border-t border-sidebar-border p-2.5", collapsed && "items-center p-2")}>
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <UsageCard />
            </motion.div>
          )}
        </AnimatePresence>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size={collapsed ? "icon" : "sm"}
              onClick={toggleSidebar}
              className={cn(!collapsed && "justify-start")}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
              {!collapsed && <span>Collapse</span>}
              {!collapsed && <Kbd className="ml-auto">[</Kbd>}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">
            {collapsed ? "Expand" : "Collapse"} sidebar <Kbd>[</Kbd>
          </TooltipContent>
        </Tooltip>
      </div>
    </motion.aside>
  )
}
