import {
  LayoutDashboard,
  ListTodo,
  Bell,
  FolderKanban,
  FileText,
  ClipboardList,
  FlaskConical,
  PlayCircle,
  Bug,
  RefreshCcw,
  Sparkles,
  History,
  Bookmark,
  BarChart3,
  Target,
  ShieldAlert,
  FileBarChart,
  Users,
  Plug,
  Settings,
  UserCog,
  CreditCard,
  Palette,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  title: string
  href: string
  icon: LucideIcon
  /** Two-key "go to" shortcut, e.g. ["g", "d"] */
  shortcut?: [string, string]
  badge?: string
  keywords?: string[]
}

export type NavGroup = { label: string; items: NavItem[] }

/**
 * Single source of truth for navigation. The sidebar, command palette,
 * mobile drawer and keyboard "go to" shortcuts all read from this list.
 *
 * Routes are flat for the frontend prototype. When auth and orgs land they
 * move under /[org]/p/[project] as described in docs/PAGE_INVENTORY.md.
 */
export const navGroups: NavGroup[] = [
  {
    label: "Main",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard, shortcut: ["g", "d"], keywords: ["home", "overview"] },
      { title: "My Tasks", href: "/tasks", icon: ListTodo, shortcut: ["g", "t"], badge: "7", keywords: ["assigned", "work"] },
      { title: "Notifications", href: "/notifications", icon: Bell, shortcut: ["g", "n"], keywords: ["inbox", "alerts"] },
    ],
  },
  {
    label: "Quality",
    items: [
      { title: "Projects", href: "/projects", icon: FolderKanban, shortcut: ["g", "p"] },
      { title: "Requirements", href: "/requirements", icon: FileText, shortcut: ["g", "r"], keywords: ["stories", "specs"] },
      { title: "Test Plans", href: "/test-plans", icon: ClipboardList, keywords: ["release", "cycle"] },
      { title: "Test Cases", href: "/test-cases", icon: FlaskConical, shortcut: ["g", "c"], keywords: ["repository", "suite"] },
      { title: "Test Execution", href: "/test-execution", icon: PlayCircle, shortcut: ["g", "e"], keywords: ["runs", "runner"] },
      { title: "Defects", href: "/defects", icon: Bug, shortcut: ["g", "b"], keywords: ["bugs", "issues"] },
      { title: "Regression", href: "/regression", icon: RefreshCcw, keywords: ["suites"] },
    ],
  },
  {
    label: "AI",
    items: [
      { title: "AI Testing Studio", href: "/ai/studio", icon: Sparkles, shortcut: ["g", "a"], keywords: ["generate", "copilot"] },
      { title: "Generation History", href: "/ai/history", icon: History, keywords: ["jobs"] },
      { title: "Saved Results", href: "/ai/saved", icon: Bookmark },
    ],
  },
  {
    label: "Analytics",
    items: [
      { title: "Quality", href: "/analytics/quality", icon: BarChart3 },
      { title: "Coverage", href: "/analytics/coverage", icon: Target },
      { title: "Defect Analytics", href: "/analytics/defects", icon: ShieldAlert },
      { title: "Execution Reports", href: "/analytics/reports", icon: FileBarChart },
    ],
  },
  {
    label: "Manage",
    items: [
      { title: "Team Members", href: "/team", icon: Users },
      { title: "Integrations", href: "/integrations", icon: Plug },
      { title: "Workspace Settings", href: "/settings/workspace", icon: Settings },
      { title: "Personal Settings", href: "/settings/personal", icon: UserCog },
      { title: "Subscription", href: "/settings/subscription", icon: CreditCard },
      { title: "Design System", href: "/design-system", icon: Palette, keywords: ["components", "tokens"] },
    ],
  },
]

export const allNavItems = navGroups.flatMap((g) => g.items)
