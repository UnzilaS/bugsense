"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import {
  Search,
  Menu,
  Sun,
  Moon,
  Monitor,
  ChevronRight,
  Sparkles,
  User,
  Settings,
  CreditCard,
  Keyboard,
  LogOut,
  HelpCircle,
  Check,
} from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Logo } from "@/components/brand/logo"
import { UserAvatar } from "@/components/patterns/primitives"
import { useWorkspace } from "./workspace"
import { useAuthActions } from "@/components/auth/auth-actions"
import { allNavItems } from "./nav-config"
import { SidebarNav } from "./app-sidebar"
import { NotificationCenter } from "./notification-center"
import { useShell } from "./shell-provider"

function useBreadcrumbs() {
  const pathname = usePathname()
  const { projects } = useWorkspace()
  const parts = pathname.split("/").filter(Boolean)
  const crumbs: { label: string; href: string }[] = []
  let acc = ""
  // Section segments with no page of their own link to their first page.
  const sections: Record<string, { label: string; href: string }> = {
    "/ai": { label: "AI", href: "/ai/studio" },
    "/analytics": { label: "Analytics", href: "/analytics/quality" },
    "/settings": { label: "Settings", href: "/settings/workspace" },
  }
  for (const p of parts) {
    acc += "/" + p
    if (sections[acc]) {
      crumbs.push(sections[acc])
      continue
    }
    const nav = allNavItems.find((i) => i.href === acc)
    let label = nav?.title
    if (!label) {
      label =
        projects.find((x) => x.key === p)?.name ??
        (/^[A-Z]+-[A-Z]+-\d+$/.test(p) ? p : null) ??
        p.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase())
    }
    crumbs.push({ label, href: acc })
  }
  return crumbs
}

export function ThemeMenuItems() {
  const { theme, setTheme } = useTheme()
  const opts = [
    { v: "dark", label: "Dark", icon: Moon },
    { v: "light", label: "Light", icon: Sun },
    { v: "system", label: "System", icon: Monitor },
  ]
  return (
    <>
      {opts.map((o) => (
        <DropdownMenuItem key={o.v} onSelect={() => setTheme(o.v)}>
          <o.icon /> {o.label}
          {theme === o.v && <Check className="ml-auto" />}
        </DropdownMenuItem>
      ))}
    </>
  )
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  React.useEffect(() => setMounted(true), [])
  const dark = !mounted || resolvedTheme === "dark"
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" onClick={() => setTheme(dark ? "light" : "dark")} aria-label={`Switch to ${dark ? "light" : "dark"} mode`}>
          {dark ? <Sun /> : <Moon />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{dark ? "Light" : "Dark"} mode</TooltipContent>
    </Tooltip>
  )
}

function UserMenu() {
  const router = useRouter()
  const { signOut } = useAuthActions()
  const { setShortcutsOpen } = useShell()
  const { me: currentUser } = useWorkspace()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background" aria-label="Open user menu">
          <UserAvatar user={currentUser} size="md" className="ring-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="flex items-center gap-2.5 py-2 font-normal">
          <UserAvatar user={currentUser} size="md" className="ring-0" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-body-sm font-medium text-foreground">{currentUser.name}</span>
            <span className="truncate text-caption text-muted-foreground">{currentUser.email}</span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={() => router.push("/settings/personal")}>
            <User /> Profile <DropdownMenuShortcut>⇧P</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => router.push("/settings/workspace")}>
            <Settings /> Workspace settings
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => router.push("/settings/subscription")}>
            <CreditCard /> Billing
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Sun /> Theme
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <ThemeMenuItems />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem onSelect={() => setShortcutsOpen(true)}>
          <Keyboard /> Keyboard shortcuts <DropdownMenuShortcut>?</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => toast("Help center opens in a new tab once docs are published")}>
          <HelpCircle /> Help & docs
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => void signOut()}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function MobileNav() {
  const { mobileNavOpen, setMobileNavOpen } = useShell()
  return (
    <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
      <SheetContent side="left" className="w-72 gap-0 bg-sidebar p-0">
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="flex h-(--spacing-topbar) items-center border-b border-sidebar-border px-4">
          <Logo />
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <SidebarNav collapsed={false} onNavigate={() => setMobileNavOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function TopNav() {
  const { setCommandOpen, setMobileNavOpen } = useShell()
  const crumbs = useBreadcrumbs()
  const router = useRouter()

  return (
    <header className="sticky top-0 z-20 flex h-(--spacing-topbar) shrink-0 items-center gap-2 border-b border-border bg-background/80 px-3 backdrop-blur-xl supports-backdrop-filter:bg-background/65 sm:px-5">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation">
        <Menu />
      </Button>
      <MobileNav />

      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-body-sm md:flex">
        <Link href="/dashboard" className="rounded-sm px-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50">
          Acme Payments
        </Link>
        {crumbs.map((c, i) => (
          <React.Fragment key={`${i}-${c.href}`}>
            <ChevronRight className="size-3.5 shrink-0 text-subtle-foreground" />
            {i === crumbs.length - 1 ? (
              <span aria-current="page" className="truncate px-1 font-medium text-foreground">
                {c.label}
              </span>
            ) : (
              <Link href={c.href} className="truncate rounded-sm px-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50">
                {c.label}
              </Link>
            )}
          </React.Fragment>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        {/* Global search */}
        <button
          onClick={() => setCommandOpen(true)}
          className={cn(
            "group hidden h-8 w-64 items-center gap-2 rounded-md border border-border bg-card/60 px-2.5 text-body-sm text-subtle-foreground outline-none transition-colors sm:flex xl:w-80",
            "hover:border-border-strong hover:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
          )}
          aria-label="Search (Ctrl+K)"
        >
          <Search className="size-3.5" />
          <span className="flex-1 text-left">Search or jump to…</span>
          <span className="flex gap-0.5">
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
          </span>
        </button>
        <Button variant="ghost" size="icon" className="sm:hidden" onClick={() => setCommandOpen(true)} aria-label="Search">
          <Search />
        </Button>

        <Button variant="soft" size="sm" className="hidden md:inline-flex" onClick={() => router.push("/ai/studio")}>
          <Sparkles /> Ask AI
        </Button>

        <span className="mx-1 hidden h-5 w-px bg-border sm:block" />
        <ThemeToggle />
        <NotificationCenter />
        <span className="ml-1">
          <UserMenu />
        </span>
      </div>
    </header>
  )
}
