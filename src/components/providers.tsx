"use client"

import * as React from "react"
import { ThemeProvider } from "next-themes"
import { MotionConfig } from "motion/react"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"

const ClerkEnabledContext = React.createContext(false)

/** True when Clerk is configured (both keys set). Without it, the development login is used. */
export function useClerkEnabled() {
  return React.useContext(ClerkEnabledContext)
}

export function Providers({ children, clerkEnabled }: { children: React.ReactNode; clerkEnabled: boolean }) {
  return (
    <ClerkEnabledContext.Provider value={clerkEnabled}>
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
        <MotionConfig reducedMotion="user">
          <TooltipProvider>
            {children}
            <Toaster position="bottom-right" />
          </TooltipProvider>
        </MotionConfig>
      </ThemeProvider>
    </ClerkEnabledContext.Provider>
  )
}
