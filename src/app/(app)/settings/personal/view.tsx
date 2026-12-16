"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import { Monitor, Moon, Sun, ShieldCheck, Lock } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PageHeader, Field, UserAvatar } from "@/components/patterns/primitives"
import { useWorkspace } from "@/components/shell/workspace"
import { useClerkEnabled } from "@/components/providers"
import { AccountSecurity, ProfileNameForm } from "@/components/auth/account-security"

export function PersonalSettingsView() {
  const { theme, setTheme } = useTheme()
  const { me, org, roleLabel } = useWorkspace()
  const clerkEnabled = useClerkEnabled()
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), []) // eslint-disable-line react-hooks/set-state-in-effect

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Personal settings" description="Your profile, appearance and sign-in security." className="pb-0" />
      <Tabs defaultValue="profile">
        <TabsList variant="line" className="mb-5">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="preferences">Appearance</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="max-w-3xl">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
              <CardDescription>Shown to people in {org.name}. Your name, email and photo come from your sign-in account.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5">
              <div className="flex items-center gap-4">
                <UserAvatar user={me} size="lg" />
                <div className="flex flex-col">
                  <span className="text-body font-medium text-foreground">{me.name}</span>
                  <span className="flex items-center gap-2 text-caption text-muted-foreground">{roleLabel} in {org.name}{me.title && <> · {me.title}</>}</span>
                </div>
              </div>
              {clerkEnabled ? (
                <ProfileNameForm />
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Full name" htmlFor="me-name"><Input id="me-name" value={me.name} readOnly /></Field>
                    <Field label="Email" htmlFor="me-email"><Input id="me-email" type="email" value={me.email} readOnly /></Field>
                  </div>
                  <p className="flex items-start gap-2 text-caption text-muted-foreground"><Lock className="mt-0.5 size-3.5 shrink-0" /> Profile editing needs Clerk sign-in, which keeps your name in sync across workspaces.</p>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="preferences" className="flex max-w-3xl flex-col gap-4">
          <Card>
            <CardHeader><CardTitle>Theme</CardTitle><CardDescription>Applies on this device right away</CardDescription></CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-label="Theme">
                {[{ v: "dark", l: "Dark", i: Moon }, { v: "light", l: "Light", i: Sun }, { v: "system", l: "System", i: Monitor }].map((t) => {
                  const on = mounted && theme === t.v
                  return (
                    <button key={t.v} role="radio" aria-checked={on} onClick={() => { setTheme(t.v); toast.success(`${t.l} theme`) }} className={cn("flex flex-col gap-2 rounded-xl border p-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50", on ? "border-primary/60 bg-primary/8" : "border-border hover:border-border-strong")}>
                      <span className={cn("flex h-16 flex-col gap-1 overflow-hidden rounded-lg border border-border p-2", t.v === "light" ? "bg-[#f7f8fb]" : t.v === "dark" ? "bg-[#0B0D12]" : "bg-gradient-to-r from-[#0B0D12] from-50% to-[#f7f8fb] to-50%")}>
                        <span className="h-1.5 w-10 rounded-full bg-[#8B7CFF]" />
                        <span className="h-1.5 w-16 rounded-full bg-[#939BAD]/50" />
                        <span className="h-1.5 w-12 rounded-full bg-[#939BAD]/30" />
                      </span>
                      <span className="flex items-center gap-1.5 px-1 text-body-sm font-medium"><t.i className="size-3.5" /> {t.l}</span>
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="flex max-w-3xl flex-col gap-4">
          {clerkEnabled ? <AccountSecurity /> : (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" /> Sign-in and sessions</CardTitle></CardHeader>
            <CardContent className="grid gap-3 text-body-sm text-muted-foreground">
              <p>Password and active sessions are managed through Clerk. Add Clerk keys to manage them here.</p>
              {process.env.NODE_ENV !== "production" && (
                <p className="flex items-center gap-2"><Badge variant="warning">Development</Badge> You’re signed in with the local development login as {me.email}.</p>
              )}
            </CardContent>
          </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
