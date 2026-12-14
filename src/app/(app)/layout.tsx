import { Suspense } from "react"
import { AppShell } from "@/components/shell/app-shell"
import { WorkspaceProvider, orgRoleLabel, toPerson, type Workspace } from "@/components/shell/workspace"
import { WorkspaceGate, ShellSkeleton } from "@/components/shell/workspace-gate"
import { getShellContext, listMembers } from "@/modules/organization/queries"
import { listProjects } from "@/modules/projects/queries"
import { getUsageSummary } from "@/modules/ai/queries"
import { listNotifications } from "@/modules/notifications/queries"
import { NotificationsProvider, type AppNotification } from "@/hooks/use-notifications"
import { AppError } from "@/core/errors"
import { connection } from "next/server"

async function loadWorkspace(): Promise<{ ws: Workspace; notifications: AppNotification[] }> {
  const [shell, members, projects, notes] = await Promise.all([getShellContext(), listMembers(), listProjects({ limit: 200 }), listNotifications({ limit: 100 })])
  const notifications: AppNotification[] = notes.items.map((n) => ({
    id: n.id,
    type: n.type.toLowerCase() as AppNotification["type"],
    title: n.title,
    body: n.body ?? "",
    at: String(n.createdAt),
    read: n.read,
    actor: n.actor?.id,
    href: n.href ?? "/notifications",
  }))
  const usage = shell.can["org:view_ai_usage"] ? await getUsageSummary() : null
  const people = members.map((m) =>
    toPerson({
      ...m.user,
      email: m.user.email,
      title: m.user.title ?? "",
      role: orgRoleLabel[m.role],
      orgRole: m.role,
      membershipId: m.membershipId,
      status: m.status.toLowerCase() as "active" | "invited" | "deactivated",
      lastActive: m.lastSeenAt ? String(m.lastSeenAt) : null,
    })
  )
  const me = people.find((p) => p.id === shell.user.id) ?? toPerson({ ...shell.user, role: orgRoleLabel[shell.role], orgRole: shell.role })
  const ws: Workspace = {
    me,
    org: shell.organization,
    organizations: shell.organizations.map((o) => ({ id: o.id, name: o.name, slug: o.slug, role: o.role })),
    role: shell.role,
    can: shell.can,
    people,
    projects: projects.items.map((p) => ({ key: p.key, name: p.name, color: p.color ?? "#8B7CFF", starred: p.starred })),
    unreadNotifications: shell.unreadNotifications,
    aiCredits: usage ? { used: usage.creditsUsed, limit: usage.creditsMonthly } : null,
  }
  return { ws, notifications }
}

async function WorkspaceLoader({ children }: { children: React.ReactNode }) {
  await connection()
  let data: Awaited<ReturnType<typeof loadWorkspace>>
  try {
    data = await loadWorkspace()
  } catch (err) {
    if (err instanceof AppError && (err.code === "UNAUTHENTICATED" || err.code === "FORBIDDEN")) {
      return <WorkspaceGate code={err.code} message={err.message} />
    }
    throw err
  }
  return (
    <WorkspaceProvider value={data.ws}>
      <NotificationsProvider initial={data.notifications}>
        <AppShell>{children}</AppShell>
      </NotificationsProvider>
    </WorkspaceProvider>
  )
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <WorkspaceLoader>{children}</WorkspaceLoader>
    </Suspense>
  )
}
