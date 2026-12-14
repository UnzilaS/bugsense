import { Skeleton } from "@/components/ui/skeleton"

/** Loading placeholder shaped like an entity detail page (header, main column, side panel). */
export function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy aria-label="Loading">
      <Skeleton className="h-3 w-20" />
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-5 w-14" />
        </div>
        <Skeleton className="h-8 w-[min(560px,90%)]" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-8 w-80" />
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    </div>
  )
}

/** Page header placeholder with the real title, so the page doesn't jump when data arrives. */
function HeaderSkeleton({ title }: { title?: string }) {
  return (
    <div className="flex flex-col gap-2">
      {title ? <h1 className="text-heading-1 text-foreground">{title}</h1> : <Skeleton className="h-8 w-56" />}
      <Skeleton className="h-4 w-[min(420px,80%)]" />
    </div>
  )
}

/** Loading placeholder for list pages: header, KPI row, toolbar and a table. */
export function ListSkeleton({ title, stats = true, rows = 8 }: { title?: string; stats?: boolean; rows?: number }) {
  return (
    <div className="flex flex-col gap-6" aria-busy aria-label="Loading">
      <HeaderSkeleton title={title} />
      {stats && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-7 w-28" />
      </div>
      <div className="overflow-hidden rounded-xl border border-border">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-border px-4 py-3 last:border-0">
            <Skeleton className="size-4" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="size-6 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Loading placeholder for card-grid pages. */
export function CardGridSkeleton({ title, cards = 6 }: { title?: string; cards?: number }) {
  return (
    <div className="flex flex-col gap-6" aria-busy aria-label="Loading">
      <HeaderSkeleton title={title} />
      <div className="flex gap-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-7 w-36" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: cards }, (_, i) => (
          <Skeleton key={i} className="h-56 rounded-xl" />
        ))}
      </div>
    </div>
  )
}

/** Loading placeholder for dashboards and analytics pages. */
export function DashboardSkeleton({ title }: { title?: string }) {
  return (
    <div className="flex flex-col gap-6" aria-busy aria-label="Loading">
      <HeaderSkeleton title={title} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  )
}
