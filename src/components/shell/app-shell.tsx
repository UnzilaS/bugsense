"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { motion } from "motion/react"
import { Kbd } from "@/components/ui/kbd"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AppSidebar } from "./app-sidebar"
import { TopNav } from "./top-nav"
import { CommandPalette } from "./command-palette"
import { ShellProvider, shortcutList, useShell } from "./shell-provider"

function ShortcutsDialog() {
  const { shortcutsOpen, setShortcutsOpen } = useShell()
  const groups = Array.from(new Set(shortcutList.map((s) => s.group)))
  return (
    <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Move around BugSense without leaving the keyboard.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-5">
          {[...groups, "Tables"].map((g) => (
            <div key={g}>
              <div className="mb-2 text-micro text-subtle-foreground uppercase">{g}</div>
              <div className="divide-y divide-border rounded-lg border border-border">
                {(g === "Tables"
                  ? [
                      { keys: ["J", "K"], label: "Move down / up a row" },
                      { keys: ["X"], label: "Select row" },
                      { keys: ["↵"], label: "Open row" },
                    ]
                  : shortcutList.filter((s) => s.group === g)
                ).map((s) => (
                  <div key={s.label} className="flex items-center justify-between px-3 py-2 text-body-sm">
                    <span className="text-foreground">{s.label}</span>
                    <span className="flex gap-1">
                      {s.keys.map((k) => (
                        <Kbd key={k}>{k}</Kbd>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Main({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  return (
    <main id="main" className="flex-1">
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto w-full max-w-(--container-content) px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
      >
        {children}
      </motion.div>
    </main>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ShellProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopNav />
          <Main>{children}</Main>
        </div>
      </div>
      <CommandPalette />
      <ShortcutsDialog />
    </ShellProvider>
  )
}
