import { Skeleton } from "@/components/ui/skeleton"
import { CardSkeleton, TableSkeleton } from "@/components/patterns/feedback"

/** Route-level loading state shared by every app page. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy aria-label="Loading page">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
      <TableSkeleton rows={6} />
    </div>
  )
}
