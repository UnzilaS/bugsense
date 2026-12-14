"use client"

import Link from "next/link"
import { SearchX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/patterns/feedback"

export default function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="We couldn’t find that page"
      description="The item may have been deleted, or the link has a typo. Try the command palette (Ctrl K) to jump by key."
      primaryAction={
        <Button asChild size="sm">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      }
      className="mt-10"
    />
  )
}
