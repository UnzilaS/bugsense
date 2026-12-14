"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { allNavItems } from "./nav-config"

type ShellState = {
  collapsed: boolean
  setCollapsed: (v: boolean) => void
  toggleSidebar: () => void
  mobileNavOpen: boolean
  setMobileNavOpen: (v: boolean) => void
  commandOpen: boolean
  setCommandOpen: (v: boolean) => void
  notificationsOpen: boolean
  setNotificationsOpen: (v: boolean) => void
  shortcutsOpen: boolean
  setShortcutsOpen: (v: boolean) => void
}

const ShellContext = React.createContext<ShellState | null>(null)

export function useShell() {
  const ctx = React.useContext(ShellContext)
  if (!ctx) throw new Error("useShell must be used inside <ShellProvider>")
  return ctx
}

const STORAGE_KEY = "bugsense:sidebar-collapsed"

/** True when focus is in a text field, so single-key shortcuts stay out of the way. */
export function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable
}

export function ShellProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [collapsed, setCollapsedState] = React.useState(false)
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false)
  const [commandOpen, setCommandOpen] = React.useState(false)
  const [notificationsOpen, setNotificationsOpen] = React.useState(false)
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false)

  React.useEffect(() => {
    // Restore the persisted sidebar preference after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCollapsedState(localStorage.getItem(STORAGE_KEY) === "1")
  }, [])

  const setCollapsed = React.useCallback((v: boolean) => {
    setCollapsedState(v)
    localStorage.setItem(STORAGE_KEY, v ? "1" : "0")
  }, [])

  const toggleSidebar = React.useCallback(() => {
    setCollapsedState((prev) => {
      localStorage.setItem(STORAGE_KEY, prev ? "0" : "1")
      return !prev
    })
  }, [])

  // Global keyboard shortcuts
  React.useEffect(() => {
    let pendingG = false
    let gTimer: ReturnType<typeof setTimeout> | undefined

    function onKeyDown(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCommandOpen((o) => !o)
        return
      }
      if (mod && e.key === "\\") {
        e.preventDefault()
        toggleSidebar()
        return
      }
      if (mod || e.altKey || isTypingTarget(e.target)) return
      if (document.querySelector("[role=dialog][data-state=open]")) return

      if (e.key === "/") {
        e.preventDefault()
        setCommandOpen(true)
        return
      }
      if (e.key === "[") {
        toggleSidebar()
        return
      }
      if (e.key === "?") {
        setShortcutsOpen(true)
        return
      }
      if (e.key === "n" && !pendingG) {
        setNotificationsOpen((o) => !o)
        return
      }
      if (pendingG) {
        const item = allNavItems.find((i) => i.shortcut?.[1] === e.key.toLowerCase())
        pendingG = false
        clearTimeout(gTimer)
        if (item) {
          e.preventDefault()
          router.push(item.href)
        }
        return
      }
      if (e.key === "g") {
        pendingG = true
        gTimer = setTimeout(() => (pendingG = false), 900)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      clearTimeout(gTimer)
    }
  }, [router, toggleSidebar])

  const value = React.useMemo(
    () => ({
      collapsed,
      setCollapsed,
      toggleSidebar,
      mobileNavOpen,
      setMobileNavOpen,
      commandOpen,
      setCommandOpen,
      notificationsOpen,
      setNotificationsOpen,
      shortcutsOpen,
      setShortcutsOpen,
    }),
    [collapsed, setCollapsed, toggleSidebar, mobileNavOpen, commandOpen, notificationsOpen, shortcutsOpen]
  )

  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>
}

export const shortcutList: { keys: string[]; label: string; group: string }[] = [
  { keys: ["⌘", "K"], label: "Open command palette", group: "General" },
  { keys: ["/"], label: "Search", group: "General" },
  { keys: ["?"], label: "Show keyboard shortcuts", group: "General" },
  { keys: ["["], label: "Collapse / expand sidebar", group: "General" },
  { keys: ["N"], label: "Open notifications", group: "General" },
  ...allNavItems
    .filter((i) => i.shortcut)
    .map((i) => ({ keys: i.shortcut!.map((k) => k.toUpperCase()), label: `Go to ${i.title}`, group: "Navigation" })),
]
