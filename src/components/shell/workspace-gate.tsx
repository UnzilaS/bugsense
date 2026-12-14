import { LockKeyhole, ShieldX } from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { Skeleton } from "@/components/ui/skeleton"

/** Shown instead of the app when there is no session or no organization membership. */
export function WorkspaceGate({ code, message }: { code: "UNAUTHENTICATED" | "FORBIDDEN"; message: string }) {
  const Icon = code === "UNAUTHENTICATED" ? LockKeyhole : ShieldX
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-background p-6">
      <Logo />
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center">
        <span className="mx-auto mb-4 grid size-11 place-items-center rounded-lg border border-border bg-elevated text-primary">
          <Icon className="size-5" />
        </span>
        <h1 className="text-heading-3 text-foreground">{code === "UNAUTHENTICATED" ? "Sign in to BugSense" : "No access to this workspace"}</h1>
        <p className="mt-2 text-body-sm text-muted-foreground">{message}</p>
        {code === "UNAUTHENTICATED" && process.env.NODE_ENV !== "production" && (
          <p className="mt-4 rounded-lg border border-border bg-elevated p-3 text-left text-caption text-muted-foreground">
            Local development: set <code className="font-mono text-foreground">AUTH_DEV_USER_EMAIL=maya@acme.dev</code> in{" "}
            <code className="font-mono text-foreground">.env.local</code>, run <code className="font-mono text-foreground">npm run db:seed</code>, then reload.
          </p>
        )}
      </div>
    </main>
  )
}

/** Placeholder while the workspace (user, org, projects) loads. */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy="true" aria-label="Loading workspace">
      <div className="hidden w-60 shrink-0 flex-col gap-3 border-r border-border bg-sidebar p-4 lg:flex">
        <Skeleton className="h-9 w-full" />
        <div className="mt-4 grid gap-2">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-7 w-full" />
          ))}
        </div>
      </div>
      <div className="flex flex-1 flex-col">
        <div className="flex h-13 items-center gap-3 border-b border-border px-6">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="ml-auto h-8 w-72" />
        </div>
        <div className="mx-auto grid w-full max-w-(--container-content) gap-4 px-8 py-8">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-96" />
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-80" />
        </div>
      </div>
    </div>
  )
}
