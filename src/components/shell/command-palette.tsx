"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Command } from "cmdk"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useTheme } from "next-themes"
import { motion } from "motion/react"
import {
  Search,
  Plus,
  Sparkles,
  Bug,
  FlaskConical,
  FileText,
  Moon,
  Sun,
  PanelLeft,
  Keyboard,
  CornerDownLeft,
  ArrowUp,
  ArrowDown,
  FolderKanban,
  LogOut,
} from "lucide-react"

import { Kbd } from "@/components/ui/kbd"
import { allNavItems } from "./nav-config"
import { useShell } from "./shell-provider"
import { useWorkspace } from "./workspace"
import { useAuthActions } from "@/components/auth/auth-actions"
import { searchWorkspace, type SearchHit } from "@/app/(app)/_data/search"

function Item({
  children,
  onSelect,
  value,
  shortcut,
}: {
  children: React.ReactNode
  onSelect: () => void
  value: string
  shortcut?: string[]
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="group flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-body-sm text-foreground/90 outline-none select-none data-[selected=true]:bg-accent data-[selected=true]:text-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground data-[selected=true]:[&_svg]:text-foreground"
    >
      {children}
      {shortcut && (
        <span className="ml-auto flex gap-1">
          {shortcut.map((k) => (
            <Kbd key={k}>{k}</Kbd>
          ))}
        </span>
      )}
    </Command.Item>
  )
}

function Group({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <Command.Group
      heading={heading}
      className="px-1.5 py-1 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-micro [&_[cmdk-group-heading]]:text-subtle-foreground [&_[cmdk-group-heading]]:uppercase"
    >
      {children}
    </Command.Group>
  )
}

/** Substring and whole-word matching beats fuzzy matching for entity keys like PAY-D-30. */
function paletteFilter(value: string, search: string) {
  const v = value.toLowerCase()
  const q = search.toLowerCase().trim()
  if (!q) return 1
  if (v.startsWith(q)) return 1
  if (v.includes(q)) return 0.8
  const words = q.split(/\s+/)
  return words.every((w) => v.includes(w)) ? 0.5 : 0
}

export function CommandPalette() {
  const { commandOpen, setCommandOpen, toggleSidebar, setShortcutsOpen } = useShell()
  const { resolvedTheme, setTheme } = useTheme()
  const router = useRouter()
  const [query, setQuery] = React.useState("")
  const { projects } = useWorkspace()
  const { signOut } = useAuthActions()
  const [hits, setHits] = React.useState<{ q: string; items: SearchHit[] }>({ q: "", items: [] })
  React.useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return
    const t = setTimeout(async () => {
      const res = await searchWorkspace(q)
      if (res.ok) setHits({ q, items: res.data })
    }, 180)
    return () => clearTimeout(t)
  }, [query])
  const results = hits.q === query.trim() ? hits.items : []
  const searching = query.trim().length >= 2 && hits.q !== query.trim()

  const run = (fn: () => void) => {
    setCommandOpen(false)
    setQuery("")
    // Let the dialog close before navigating/acting.
    requestAnimationFrame(fn)
  }

  const showEntities = query.trim().length > 0

  return (
    <DialogPrimitive.Root open={commandOpen} onOpenChange={setCommandOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Content
          className="fixed top-[14vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-[640px] -translate-x-1/2 outline-none"
          aria-describedby={undefined}
        >
          <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden rounded-2xl border border-border bg-popover shadow-overlay"
          >
            <Command label="Command palette" loop filter={paletteFilter} className="flex flex-col">
              <div className="flex items-center gap-2.5 border-b border-border px-4">
                <Search className="size-4 text-muted-foreground" />
                <Command.Input
                  value={query}
                  onValueChange={setQuery}
                  autoFocus
                  placeholder="Search pages, test cases, defects, or type a command…"
                  className="h-13 flex-1 bg-transparent text-body-lg text-foreground outline-none placeholder:text-subtle-foreground"
                />
                <Kbd>Esc</Kbd>
              </div>
              <Command.List className="max-h-[min(60vh,440px)] overflow-y-auto overscroll-contain py-1.5">
                <Command.Empty className="flex flex-col items-center gap-1 py-12 text-center">
                  <Search className="size-5 text-subtle-foreground" />
                  <span className="text-body-sm text-foreground">No results for “{query}”</span>
                  <span className="text-caption text-muted-foreground">Try a key like PAY-TC-201 or a page name.</span>
                </Command.Empty>

                <Group heading="Quick actions">
                  <Item value="new test case create" onSelect={() => run(() => router.push("/test-cases?new=1"))} shortcut={["C"]}>
                    <Plus /> Create test case
                  </Item>
                  <Item value="report defect bug new" onSelect={() => run(() => router.push("/defects?new=1"))}>
                    <Bug /> Report a defect
                  </Item>
                  <Item value="generate ai tests studio" onSelect={() => run(() => router.push("/ai/studio"))}>
                    <Sparkles className="text-primary!" /> Generate tests with AI
                  </Item>
                  <Item value="new project" onSelect={() => run(() => router.push("/projects?new=1"))}>
                    <FolderKanban /> Create project
                  </Item>
                </Group>

                <Group heading="Navigate">
                  {allNavItems.map((item) => {
                    const Icon = item.icon
                    return (
                      <Item
                        key={item.href}
                        value={`go ${item.title} ${item.keywords?.join(" ") ?? ""}`}
                        onSelect={() => run(() => router.push(item.href))}
                        shortcut={item.shortcut?.map((k) => k.toUpperCase())}
                      >
                        <Icon /> {item.title}
                      </Item>
                    )
                  })}
                </Group>

                {showEntities && (
                  <>
                    <Group heading="Projects">
                      {projects.map((p) => (
                        <Item key={p.key} value={`${p.key} ${p.name}`} onSelect={() => run(() => router.push(`/projects/${p.key}`))}>
                          <span className="size-3 rounded-[4px]" style={{ background: p.color }} />
                          {p.name}
                          <span className="ml-auto font-mono text-caption text-muted-foreground">{p.key}</span>
                        </Item>
                      ))}
                    </Group>
                    {(["testcase", "defect", "requirement"] as const).map((type) => {
                      const items = results.filter((h) => h.type === type)
                      if (!items.length) return null
                      const Icon = type === "testcase" ? FlaskConical : type === "defect" ? Bug : FileText
                      return (
                        <Group key={type} heading={type === "testcase" ? "Test cases" : type === "defect" ? "Defects" : "Requirements"}>
                          {items.map((h) => (
                            <Item key={h.key} value={`${h.key} ${h.title} ${query}`} onSelect={() => run(() => router.push(h.href))}>
                              <Icon />
                              <span className="w-24 shrink-0 font-mono text-caption text-muted-foreground">{h.key}</span>
                              <span className="truncate">{h.title}</span>
                            </Item>
                          ))}
                        </Group>
                      )
                    })}
                    {searching && <div className="px-4 py-2 text-caption text-muted-foreground">Searching…</div>}
                  </>
                )}

                <Group heading="Preferences">
                  <Item value="toggle theme dark light mode" onSelect={() => run(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))}>
                    {resolvedTheme === "dark" ? <Sun /> : <Moon />} Switch to {resolvedTheme === "dark" ? "light" : "dark"} mode
                  </Item>
                  <Item value="toggle sidebar collapse" onSelect={() => run(toggleSidebar)} shortcut={["["]}>
                    <PanelLeft /> Toggle sidebar
                  </Item>
                  <Item value="keyboard shortcuts help" onSelect={() => run(() => setShortcutsOpen(true))} shortcut={["?"]}>
                    <Keyboard /> Keyboard shortcuts
                  </Item>
                  <Item value="sign out log out" onSelect={() => run(() => void signOut())}>
                    <LogOut /> Sign out
                  </Item>
                </Group>
              </Command.List>
              <div className="flex items-center gap-4 border-t border-border bg-elevated/40 px-4 py-2 text-caption text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Kbd><ArrowUp /></Kbd>
                  <Kbd><ArrowDown /></Kbd> navigate
                </span>
                <span className="flex items-center gap-1">
                  <Kbd><CornerDownLeft /></Kbd> open
                </span>
                <span className="ml-auto flex items-center gap-1.5">
                  <Sparkles className="size-3 text-primary" /> Tip: type a key like <span className="font-mono text-foreground">PAY-D-30</span>
                </span>
              </div>
            </Command>
          </motion.div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
