"use client"

import Link from "next/link"
import { SearchX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/patterns/feedback"
import { Logo } from "@/components/brand/logo"

// Unknown URLs outside the app shell (e.g. /nope) land here.
export default function RootNotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-background p-6">
      <Logo />
      <EmptyState
        icon={SearchX}
        title="We couldn’t find that page"
        description="The link may be broken or the page may have moved."
        primaryAction={
          <Button asChild size="sm">
            <Link href="/dashboard">Go to dashboard</Link>
          </Button>
        }
        className="w-full max-w-lg"
      />
    </main>
  )
}
