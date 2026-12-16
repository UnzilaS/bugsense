"use client"

import * as React from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import { UserPlus, Users, MailCheck, ShieldCheck, UserX, Send, Check, Minus, MoreHorizontal, RotateCw, UserMinus, Mail } from "lucide-react"

import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { PageHeader, StatCard, UserAvatar, Field } from "@/components/patterns/primitives"
import { useConfirm } from "@/components/patterns/feedback"
import { DataTable, SortableHeader, selectColumn, facetFilter } from "@/components/data-table/data-table"
import { useQueryFlag } from "@/hooks/use-query-flag"
import { useRouter } from "next/navigation"
import { useWorkspace, type Person } from "@/components/shell/workspace"
import { useServerState } from "@/hooks/use-server-state"
import { call } from "@/lib/action-client"
import { inviteMemberAction, removeMemberAction, resendInviteAction, updateMemberAction } from "@/modules/organization/actions"
import { can as canDo, type OrgRole, type ProjectRole, type Permission } from "@/core/rbac/permissions"
import { WORKSPACE_ROLES, workspaceRoleMeta, type WorkspaceRole } from "@/core/rbac/workspace-roles"

type User = Person
const assignable = WORKSPACE_ROLES
const roleLabel = (r: WorkspaceRole | "OWNER") => workspaceRoleMeta[r].label
const statusMeta = { active: { label: "Active", variant: "success" }, invited: { label: "Invited", variant: "info" }, deactivated: { label: "Deactivated", variant: "neutral" } } as const

/** Columns of the permission matrix, one per workspace role. */
const matrixCols: { label: string; orgRole: OrgRole; projectRole?: ProjectRole }[] = [
  { label: "Owner", orgRole: "OWNER" },
  { label: "Org Admin", orgRole: "ADMIN" },
  { label: "QA Lead", orgRole: "MEMBER", projectRole: "QA_LEAD" },
  { label: "QA Engineer", orgRole: "MEMBER", projectRole: "QA_ENGINEER" },
  { label: "Developer", orgRole: "MEMBER", projectRole: "DEVELOPER" },
  { label: "Product", orgRole: "MEMBER", projectRole: "PRODUCT" },
  { label: "Viewer", orgRole: "VIEWER", projectRole: "VIEWER" },
]
const permissions: { label: string; perm: Permission }[] = [
  { label: "View projects, cases and defects", perm: "testcase:view" },
  { label: "Create and edit test cases", perm: "testcase:edit" },
  { label: "Execute test runs", perm: "execution:execute" },
  { label: "Report defects", perm: "defect:create" },
  { label: "Triage defects", perm: "defect:triage" },
  { label: "Use AI generation", perm: "ai:generate_tests" },
  { label: "Manage test plans", perm: "plan:manage" },
  { label: "Create projects", perm: "project:create" },
  { label: "Manage members", perm: "org:manage_members" },
  { label: "Manage integrations", perm: "org:manage_integrations" },
  { label: "Billing and workspace deletion", perm: "org:manage_billing" },
]

export function TeamView() {
  const router = useRouter()
  const { people, me, can } = useWorkspace()
  const manage = !!can["org:manage_members"]
  const [data, setData] = useServerState(people)
  const [inviteFlag, setInviteFlag] = useQueryFlag("invite")
  const [confirm, confirmDialog] = useConfirm()
  const editable = (u: User) => manage && u.id !== me.id && u.orgRole !== "OWNER" && !!u.membershipId

  const update = async (rows: User[], patch: { role?: WorkspaceRole; status?: "ACTIVE" | "DEACTIVATED" }, success: string) => {
    const results = await Promise.all(rows.map((u) => call(updateMemberAction({ membershipId: u.membershipId, ...patch }))))
    const done = results.filter(Boolean).length
    if (done) {
      toast.success(success)
      router.refresh()
    }
  }
  const setRole = (rows: User[], role: WorkspaceRole) => {
    setData((d) => d.map((u) => (rows.some((r) => r.id === u.id) ? { ...u, workspaceRole: role, role: roleLabel(role) } : u)))
    return update(rows, { role }, rows.length > 1 ? `${rows.length} members are now ${roleLabel(role)}` : `Role changed to ${roleLabel(role)}`)
  }
  const deactivate = (rows: User[], clear?: () => void) =>
    confirm({
      title: rows.length > 1 ? `Deactivate ${rows.length} members?` : `Deactivate ${rows[0].name}?`,
      description: "They lose access right away. Their work, comments and history stay. You can reactivate them later.",
      destructive: true,
      confirmLabel: "Deactivate",
      onConfirm: async () => {
        clear?.()
        await update(rows, { status: "DEACTIVATED" }, `${rows.length} member${rows.length > 1 ? "s" : ""} deactivated`)
      },
    })
  const remove = (u: User) =>
    confirm({
      title: `Remove ${u.name} from the workspace?`,
      description: "They lose access right away and are removed from every project. Their test cases, runs, defects and comments stay.",
      destructive: true,
      confirmLabel: "Remove member",
      onConfirm: async () => {
        if (await call(removeMemberAction({ membershipId: u.membershipId }), { success: `${u.name} was removed` })) {
          setData((d) => d.filter((x) => x.id !== u.id))
          router.refresh()
        }
      },
    })
  const revoke = (u: User) =>
    confirm({
      title: `Revoke the invite for ${u.email}?`,
      description: "The invite link stops working. You can invite them again later.",
      destructive: true,
      confirmLabel: "Revoke invite",
      onConfirm: async () => {
        if (await call(removeMemberAction({ membershipId: u.membershipId }), { success: `Invite for ${u.email} revoked` })) router.refresh()
      },
    })
  const resend = async (u: User) => {
    await call(resendInviteAction({ membershipId: u.membershipId }), { success: `Invite sent again to ${u.email}` })
  }

  const columns: ColumnDef<User, unknown>[] = [
    selectColumn<User>(),
    {
      accessorKey: "name",
      meta: { label: "Member" },
      header: ({ column }) => <SortableHeader column={column} title="Member" />,
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <UserAvatar user={row.original} size="md" />
          <div className="flex flex-col"><span className="font-medium text-foreground">{row.original.name}{row.original.id === me.id && <span className="ml-1.5 text-caption text-subtle-foreground">(you)</span>}</span><span className="text-caption text-muted-foreground">{row.original.email}</span></div>
        </div>
      ),
    },
    { accessorKey: "title", meta: { label: "Title" }, header: "Title", cell: ({ row }) => <span className="text-muted-foreground">{row.original.title}</span> },
    {
      accessorKey: "role",
      meta: { label: "Role" },
      header: ({ column }) => <SortableHeader column={column} title="Role" />,
      filterFn: facetFilter,
      cell: ({ row }) => {
        const u = row.original
        if (!editable(u)) return <span className="px-2 text-body-sm">{u.role}</span>
        return (
          <div onClick={(e) => e.stopPropagation()}>
            <Select value={u.workspaceRole && u.workspaceRole !== "OWNER" ? u.workspaceRole : "MEMBER"} onValueChange={(v) => setRole([u], v as WorkspaceRole)}>
              <SelectTrigger size="sm" className="w-52 border-transparent bg-transparent text-body-sm hover:border-border" aria-label={`Role for ${u.name}`}><SelectValue /></SelectTrigger>
              <SelectContent>{assignable.map((r) => <RoleOption key={r} role={r} />)}</SelectContent>
            </Select>
          </div>
        )
      },
    },
    { accessorKey: "status", meta: { label: "Status" }, header: "Status", filterFn: facetFilter, cell: ({ row }) => <Badge variant={statusMeta[row.original.status].variant} dot>{statusMeta[row.original.status].label}</Badge> },
    { accessorKey: "lastActive", meta: { label: "Last active" }, header: ({ column }) => <SortableHeader column={column} title="Last active" />, cell: ({ row }) => <span className="text-caption text-muted-foreground">{row.original.status === "invited" ? "Not joined yet" : (row.original.lastActive ? timeAgo(row.original.lastActive) : "Never")}</span> },
    {
      id: "actions",
      enableHiding: false,
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const u = row.original
        if (!editable(u)) return null
        return (
          <div onClick={(e) => e.stopPropagation()} className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="ghost" aria-label={`Actions for ${u.name}`}><MoreHorizontal /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {u.status === "invited" && (
                  <>
                    <DropdownMenuItem onSelect={() => void resend(u)}><RotateCw /> Resend invite</DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onSelect={() => revoke(u)}><Mail /> Revoke invite</DropdownMenuItem>
                  </>
                )}
                {u.status === "active" && <DropdownMenuItem onSelect={() => deactivate([u])}><UserX /> Deactivate</DropdownMenuItem>}
                {u.status === "deactivated" && (
                  <DropdownMenuItem onSelect={() => void update([u], { status: "ACTIVE" }, `${u.name} reactivated`)}><RotateCw /> Reactivate</DropdownMenuItem>
                )}
                {u.status !== "invited" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => remove(u)}><UserMinus /> Remove from workspace</DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )
      },
    },
  ]

  const active = data.filter((u) => u.status === "active").length
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Team members" description="Who can access this workspace and what they're allowed to do." className="pb-0" actions={manage ? <Button size="sm" onClick={() => setInviteFlag("1")}><UserPlus /> Invite members</Button> : undefined} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Active members" value={active} icon={Users} color="var(--primary)" />
        <StatCard index={1} label="Pending invites" value={data.filter((u) => u.status === "invited").length} icon={MailCheck} color="var(--info)" />
        <StatCard index={2} label="Owners and admins" value={data.filter((u) => u.status === "active" && (u.orgRole === "OWNER" || u.orgRole === "ADMIN")).length} icon={ShieldCheck} color="var(--success)" />
        <StatCard index={3} label="Deactivated" value={data.filter((u) => u.status === "deactivated").length} icon={UserX} color="var(--muted-foreground)" />
      </div>

      <Tabs defaultValue="members">
        <TabsList variant="line" className="mb-4">
          <TabsTrigger value="members">Members</TabsTrigger>
          <TabsTrigger value="roles">Roles and permissions</TabsTrigger>
        </TabsList>
        <TabsContent value="members">
          <DataTable
            columns={columns}
            data={data}
            getRowId={(r) => r.id}
            searchPlaceholder="Search by name or email…"
            initialVisibility={{ title: false }}
            facets={[
              { columnId: "role", title: "Role", options: (["OWNER", ...assignable] as const).map((r) => ({ value: roleLabel(r), label: roleLabel(r) })) },
              { columnId: "status", title: "Status", options: Object.entries(statusMeta).map(([v, m]) => ({ value: v, label: m.label })) },
            ]}
            bulkActions={manage ? [
              { label: "Make QA Engineer", icon: ShieldCheck, onClick: (rows, clear) => { const ok = rows.filter(editable); if (!ok.length) return toast.error("You can't change your own role or the owner's"); setRole(ok, "QA_ENGINEER"); clear() } },
              { label: "Deactivate", icon: UserX, destructive: true, onClick: (rows, clear) => { const ok = rows.filter((r) => editable(r) && r.status === "active"); if (!ok.length) return toast.error("You can't deactivate yourself or the owner"); deactivate(ok, clear) } },
            ] : undefined}
          />
        </TabsContent>
        <TabsContent value="roles" className="flex flex-col gap-3">
          <p className="text-body-sm text-muted-foreground">
            Owners and Organization Admins can do everything in every project. QA Leads, QA Engineers, Developers, Product Managers and Viewers have that role in every project, unless a different role is set on a single project. Members with project access only see just the projects they are added to. Every rule is enforced on the server.
          </p>
          <Card className="py-0">
            <CardContent className="overflow-x-auto px-0">
              <table className="w-full min-w-[760px] text-body-sm">
                <thead>
                  <tr className="border-b border-border text-caption text-muted-foreground">
                    <th className="px-5 py-3 text-left font-medium">Permission</th>
                    {matrixCols.map((r) => <th key={r.label} className="px-2 py-3 text-center font-medium">{r.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {permissions.map((p) => (
                    <tr key={p.label} className="border-b border-border last:border-0">
                      <td className="px-5 py-3">{p.label}</td>
                      {matrixCols.map((r) => (
                        <td key={r.label} className="px-2 py-3 text-center">
                          {canDo({ orgRole: r.orgRole, projectRole: r.projectRole }, p.perm) ? <Check className="mx-auto size-4 text-success" aria-label="Allowed" /> : <Minus className="mx-auto size-4 text-subtle-foreground" aria-label="Not allowed" />}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <InviteDialog
        open={!!inviteFlag}
        onOpenChange={(v) => setInviteFlag(v ? "1" : null)}
        existing={data.map((u) => u.email.toLowerCase())}
        onInvite={async (emails, role) => {
          const results = await Promise.all(emails.map((email) => call(inviteMemberAction({ email, role }))))
          const sent = results.filter(Boolean).length
          if (sent) {
            toast.success(`${sent} invite${sent > 1 ? "s" : ""} sent`, { description: `They'll join as ${roleLabel(role)} once they accept the email.` })
            router.refresh()
          }
        }}
      />
      {confirmDialog}
    </div>
  )
}

function RoleOption({ role }: { role: WorkspaceRole }) {
  return (
    <SelectItem value={role} textValue={workspaceRoleMeta[role].label}>
      {workspaceRoleMeta[role].label}
    </SelectItem>
  )
}

function InviteDialog({ open, onOpenChange, onInvite, existing }: { open: boolean; onOpenChange: (v: boolean) => void; onInvite: (emails: string[], role: WorkspaceRole) => void; existing: string[] }) {
  const [text, setText] = React.useState("")
  const [role, setRole] = React.useState<WorkspaceRole>("QA_ENGINEER")
  const [error, setError] = React.useState<string>()
  const emails = text.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean)

  const submit = () => {
    if (!emails.length) return setError("Add at least one email address.")
    const bad = emails.filter((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))
    if (bad.length) return setError(`Not a valid email: ${bad.join(", ")}`)
    const dupes = emails.filter((e) => existing.includes(e.toLowerCase()))
    if (dupes.length) return setError(`Already in the workspace: ${dupes.join(", ")}`)
    onInvite(emails.map((e) => e.toLowerCase()), role)
    setText("")
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setError(undefined); onOpenChange(v) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite members</DialogTitle>
          <DialogDescription>We&apos;ll email each person an invitation link. Each active member uses one seat.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Email addresses" htmlFor="inv-emails" required error={error} hint="Separate with commas or new lines.">
            <Textarea id="inv-emails" autoFocus value={text} aria-invalid={!!error} onChange={(e) => { setText(e.target.value); setError(undefined) }} placeholder="name@company.com, teammate@company.com" />
          </Field>
          <Field label="Role" htmlFor="inv-role" hint={workspaceRoleMeta[role].description}>
            <Select value={role} onValueChange={(v) => setRole(v as WorkspaceRole)}>
              <SelectTrigger id="inv-role" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{assignable.map((r) => <RoleOption key={r} role={r} />)}</SelectContent>
            </Select>
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit}><Send /> Send {emails.length > 1 ? `${emails.length} invites` : "invite"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
