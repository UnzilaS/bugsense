"use client"

import * as React from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { toast } from "sonner"
import { UserPlus, Users, MailCheck, ShieldCheck, UserX, Send, Check, Minus } from "lucide-react"

import { timeAgo } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { PageHeader, StatCard, UserAvatar, Field } from "@/components/patterns/primitives"
import { useConfirm, useSimulatedLoading } from "@/components/patterns/feedback"
import { DataTable, SortableHeader, selectColumn, facetFilter } from "@/components/data-table/data-table"
import { users as seed, projects, type User, type Role } from "@/mocks/data"
import { useQueryFlag } from "@/hooks/use-query-flag"

const roles: Role[] = ["Owner", "Admin", "QA Lead", "QA Engineer", "Developer", "Product", "Viewer"]
const statusMeta = { active: { label: "Active", variant: "success" }, invited: { label: "Invited", variant: "info" }, deactivated: { label: "Deactivated", variant: "neutral" } } as const

const permissions = [
  { label: "View projects, cases and defects", roles: roles },
  { label: "Create and edit test cases", roles: ["Owner", "Admin", "QA Lead", "QA Engineer"] },
  { label: "Execute test runs", roles: ["Owner", "Admin", "QA Lead", "QA Engineer", "Developer"] },
  { label: "Report and update defects", roles: ["Owner", "Admin", "QA Lead", "QA Engineer", "Developer", "Product"] },
  { label: "Use AI generation", roles: ["Owner", "Admin", "QA Lead", "QA Engineer"] },
  { label: "Manage test plans and releases", roles: ["Owner", "Admin", "QA Lead"] },
  { label: "Manage members and integrations", roles: ["Owner", "Admin"] },
  { label: "Billing and workspace deletion", roles: ["Owner"] },
]

export function TeamView() {
  const loading = useSimulatedLoading()
  const [data, setData] = React.useState(seed)
  const [inviteFlag, setInviteFlag] = useQueryFlag("invite")
  const [confirm, confirmDialog] = useConfirm()

  const setRole = (ids: string[], role: Role) => {
    setData((d) => d.map((u) => (ids.includes(u.id) ? { ...u, role } : u)))
    toast.success(ids.length > 1 ? `${ids.length} members are now ${role}` : `Role changed to ${role}`)
  }
  const deactivate = (rows: User[], clear?: () => void) =>
    confirm({
      title: rows.length > 1 ? `Deactivate ${rows.length} members?` : `Deactivate ${rows[0].name}?`,
      description: "They lose access right away. Their work, comments and history stay. You can reactivate them later.",
      destructive: true,
      confirmLabel: "Deactivate",
      onConfirm: () => {
        const ids = rows.map((r) => r.id)
        setData((d) => d.map((u) => (ids.includes(u.id) ? { ...u, status: "deactivated" } : u)))
        clear?.()
        toast.success(`${rows.length} member${rows.length > 1 ? "s" : ""} deactivated`)
      },
    })

  const columns: ColumnDef<User, unknown>[] = [
    selectColumn<User>(),
    {
      accessorKey: "name",
      meta: { label: "Member" },
      header: ({ column }) => <SortableHeader column={column} title="Member" />,
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <UserAvatar user={row.original} size="md" />
          <div className="flex flex-col"><span className="font-medium text-foreground">{row.original.name}{row.original.id === "u1" && <span className="ml-1.5 text-caption text-subtle-foreground">(you)</span>}</span><span className="text-caption text-muted-foreground">{row.original.email}</span></div>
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
        if (u.role === "Owner" || u.id === "u1") return <span className="px-2 text-body-sm">{u.role}</span>
        return (
          <div onClick={(e) => e.stopPropagation()}>
            <Select value={u.role} onValueChange={(v) => setRole([u.id], v as Role)}>
              <SelectTrigger size="sm" className="w-36 border-transparent bg-transparent text-body-sm hover:border-border" aria-label={`Role for ${u.name}`}><SelectValue /></SelectTrigger>
              <SelectContent>{roles.filter((r) => r !== "Owner").map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        )
      },
    },
    { accessorKey: "status", meta: { label: "Status" }, header: "Status", filterFn: facetFilter, cell: ({ row }) => <Badge variant={statusMeta[row.original.status].variant} dot>{statusMeta[row.original.status].label}</Badge> },
    { accessorKey: "lastActive", meta: { label: "Last active" }, header: ({ column }) => <SortableHeader column={column} title="Last active" />, cell: ({ row }) => <span className="text-caption text-muted-foreground">{row.original.status === "invited" ? "Not joined yet" : timeAgo(row.original.lastActive)}</span> },
    {
      id: "actions",
      enableHiding: false,
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => {
        const u = row.original
        if (u.status === "invited") return <Button size="xs" variant="ghost" onClick={(e) => { e.stopPropagation(); toast.success(`Invite resent to ${u.email}`) }}><Send /> Resend</Button>
        if (u.status === "deactivated") return <Button size="xs" variant="ghost" onClick={(e) => { e.stopPropagation(); setData((d) => d.map((x) => (x.id === u.id ? { ...x, status: "active" } : x))); toast.success(`${u.name} reactivated`) }}>Reactivate</Button>
        return null
      },
    },
  ]

  const active = data.filter((u) => u.status === "active").length
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Team members" description="Who can access this workspace and what they're allowed to do." className="pb-0" actions={<Button size="sm" onClick={() => setInviteFlag("1")}><UserPlus /> Invite members</Button>} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} label="Active members" value={active} icon={Users} color="var(--primary)" />
        <StatCard index={1} label="Pending invites" value={data.filter((u) => u.status === "invited").length} icon={MailCheck} color="var(--info)" />
        <StatCard index={2} label="Seats used" value={`${active}/30`} icon={ShieldCheck} color="var(--success)" />
        <StatCard index={3} label="Deactivated" value={data.filter((u) => u.status === "deactivated").length} icon={UserX} color="var(--muted-foreground)" />
      </div>

      <Tabs defaultValue="members">
        <TabsList variant="line" className="mb-4">
          <TabsTrigger value="members">Members</TabsTrigger>
          <TabsTrigger value="roles">Roles and permissions</TabsTrigger>
        </TabsList>
        <TabsContent value="members">
          <DataTable
            loading={loading}
            columns={columns}
            data={data}
            getRowId={(r) => r.id}
            searchPlaceholder="Search by name or email…"
            initialVisibility={{ title: false }}
            facets={[
              { columnId: "role", title: "Role", options: roles.map((r) => ({ value: r, label: r })) },
              { columnId: "status", title: "Status", options: Object.entries(statusMeta).map(([v, m]) => ({ value: v, label: m.label })) },
            ]}
            bulkActions={[
              { label: "Make QA Engineer", icon: ShieldCheck, onClick: (rows, clear) => { setRole(rows.filter((r) => r.role !== "Owner" && r.id !== "u1").map((r) => r.id), "QA Engineer"); clear() } },
              { label: "Deactivate", icon: UserX, destructive: true, onClick: (rows, clear) => { const ok = rows.filter((r) => r.role !== "Owner" && r.id !== "u1"); if (!ok.length) return toast.error("You can't deactivate yourself or the owner"); deactivate(ok, clear) } },
            ]}
          />
        </TabsContent>
        <TabsContent value="roles">
          <Card className="py-0">
            <CardContent className="overflow-x-auto px-0">
              <table className="w-full min-w-[760px] text-body-sm">
                <thead>
                  <tr className="border-b border-border text-caption text-muted-foreground">
                    <th className="px-5 py-3 text-left font-medium">Permission</th>
                    {roles.map((r) => <th key={r} className="px-2 py-3 text-center font-medium">{r}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {permissions.map((p) => (
                    <tr key={p.label} className="border-b border-border last:border-0">
                      <td className="px-5 py-3">{p.label}</td>
                      {roles.map((r) => (
                        <td key={r} className="px-2 py-3 text-center">
                          {p.roles.includes(r) ? <Check className="mx-auto size-4 text-success" aria-label="Allowed" /> : <Minus className="mx-auto size-4 text-subtle-foreground" aria-label="Not allowed" />}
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
        existing={data.map((u) => u.email)}
        onInvite={(emails, role) => {
          setData((d) => [
            ...d,
            ...emails.map((email, i) => {
              const name = email.split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
              return { id: `inv${Date.now()}${i}`, name, email, initials: name.split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase(), role, color: "#939BAD", title: "Invited", status: "invited" as const, lastActive: "2026-12-14T09:00:00Z" }
            }),
          ])
          toast.success(`${emails.length} invite${emails.length > 1 ? "s" : ""} sent`, { description: `Joining as ${role}` })
        }}
      />
      {confirmDialog}
    </div>
  )
}

function InviteDialog({ open, onOpenChange, onInvite, existing }: { open: boolean; onOpenChange: (v: boolean) => void; onInvite: (emails: string[], role: Role) => void; existing: string[] }) {
  const [text, setText] = React.useState("")
  const [role, setRole] = React.useState<Role>("QA Engineer")
  const [project, setProject] = React.useState("all")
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
          <DialogDescription>Invites expire after 7 days. Each active member uses one seat.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label="Email addresses" htmlFor="inv-emails" required error={error} hint="Separate with commas or new lines.">
            <Textarea id="inv-emails" autoFocus value={text} aria-invalid={!!error} onChange={(e) => { setText(e.target.value); setError(undefined) }} placeholder="name@company.com, teammate@company.com" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Role" htmlFor="inv-role">
              <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                <SelectTrigger id="inv-role" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{roles.filter((r) => r !== "Owner").map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Projects" htmlFor="inv-project">
              <Select value={project} onValueChange={setProject}>
                <SelectTrigger id="inv-project" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">All projects</SelectItem>{projects.map((p) => <SelectItem key={p.key} value={p.key}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit}><Send /> Send {emails.length > 1 ? `${emails.length} invites` : "invite"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
