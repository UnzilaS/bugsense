"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, CreditCard, Download, ExternalLink, Sparkles, Users, Lock, CalendarX } from "lucide-react"

import { cn } from "@/lib/utils"
import { formatDate, formatCurrency } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PageHeader } from "@/components/patterns/primitives"
import { EmptyState, useConfirm } from "@/components/patterns/feedback"
import { call } from "@/lib/action-client"
import { downloadCsv } from "@/lib/download"
import { setCancelAtPeriodEndAction } from "@/modules/billing/actions"

type Invoice = { id: string; number: string; status: string; currency: string; subtotal: number; tax: number; total: number; periodStart: string | null; periodEnd: string | null; issuedAt: string; paidAt: string | null; hostedUrl: string | null }
export type Billing = {
  subscription: { plan: string; status: string; seats: number; aiCreditsMonthly: number; currentPeriodStart: string | null; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean } | null
  seatsUsed: number
  aiCreditsUsed: number
  invoices: Invoice[]
}

/** Product catalog shown on the pricing cards. Prices come from the billing provider once it is connected. */
const PLANS = [
  { id: "FREE", name: "Free", price: "$0", unit: "Up to 3 users", features: ["1 project", "Test cases and runs", "Basic defect tracking", "Community support"] },
  { id: "TEAM", name: "Team", price: "$29", unit: "per user / month", features: ["Unlimited projects", "Test plans and cycles", "Jira, GitHub, Slack", "Analytics dashboards", "Email support"] },
  { id: "BUSINESS", name: "Business", price: "$59", unit: "per user / month", features: ["Everything in Team", "AI regression selection", "SSO (SAML) and SCIM", "Audit log and roles", "Priority support"] },
  { id: "ENTERPRISE", name: "Enterprise", price: "Custom", unit: "Annual contract", features: ["Everything in Business", "Data residency", "Dedicated success manager", "Custom contracts and SLA"] },
]
const invoiceVariant: Record<string, "success" | "neutral" | "warning" | "danger"> = { PAID: "success", OPEN: "warning", DRAFT: "neutral", VOID: "neutral", UNCOLLECTIBLE: "danger" }
const statusVariant: Record<string, "success" | "info" | "warning" | "danger"> = { ACTIVE: "success", TRIALING: "info", PAST_DUE: "warning", CANCELED: "danger" }

export function SubscriptionView({ billing }: { billing: Billing | null }) {
  const router = useRouter()
  const [confirm, confirmDialog] = useConfirm()

  if (!billing) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Subscription" description="Your plan, usage and invoices." className="pb-0" />
        <EmptyState icon={Lock} title="Only workspace owners can see billing" description="Ask an owner to change the plan, seats or payment details." />
      </div>
    )
  }

  const sub = billing.subscription
  const plan = PLANS.find((p) => p.id === sub?.plan) ?? PLANS[0]
  const usage = [
    { label: "Seats", icon: Users, used: billing.seatsUsed, total: sub?.seats ?? 0 },
    { label: "AI credits this month", icon: Sparkles, used: billing.aiCreditsUsed, total: sub?.aiCreditsMonthly ?? 0 },
  ]

  const toggleCancel = () => {
    if (!sub) return
    const cancel = !sub.cancelAtPeriodEnd
    confirm({
      title: cancel ? "Cancel at the end of this period?" : "Keep your subscription?",
      description: cancel
        ? `The ${plan.name} plan stays active until ${sub.currentPeriodEnd ? formatDate(sub.currentPeriodEnd, { month: "long", day: "numeric", year: "numeric" }) : "the end of the period"}. After that the workspace moves to Free. You can undo this until then.`
        : "Your plan renews as normal at the end of this period.",
      destructive: cancel,
      confirmLabel: cancel ? "Cancel at period end" : "Keep subscription",
      onConfirm: async () => {
        if (await call(setCancelAtPeriodEndAction({ cancelAtPeriodEnd: cancel }), { success: cancel ? "Subscription will end at the period end" : "Subscription will renew" })) router.refresh()
      },
    })
  }

  const download = (inv: Invoice) => {
    if (inv.hostedUrl) return window.open(inv.hostedUrl, "_blank", "noopener,noreferrer")
    downloadCsv(`${inv.number}.csv`, [["invoice", "issued", "period_start", "period_end", "subtotal", "tax", "total", "currency", "status"], [inv.number, inv.issuedAt.slice(0, 10), inv.periodStart?.slice(0, 10) ?? "", inv.periodEnd?.slice(0, 10) ?? "", inv.subtotal, inv.tax, inv.total, inv.currency, inv.status.toLowerCase()]])
    toast.success(`${inv.number} downloaded`)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Subscription" description="Your plan, usage and invoices." className="pb-0" />

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="relative overflow-hidden xl:col-span-2">
          <div className="pointer-events-none absolute inset-0 bg-brand-glow opacity-60" />
          <CardHeader className="relative">
            <CardTitle className="flex items-center gap-2">
              {plan.name} plan
              {sub && <Badge variant={statusVariant[sub.status] ?? "neutral"} className="capitalize">{sub.status.toLowerCase().replace("_", " ")}</Badge>}
              {sub?.cancelAtPeriodEnd && <Badge variant="warning">Ends at period end</Badge>}
            </CardTitle>
            <CardDescription>
              {sub?.currentPeriodEnd
                ? `${sub.cancelAtPeriodEnd ? "Ends" : "Renews"} ${formatDate(sub.currentPeriodEnd, { month: "long", day: "numeric", year: "numeric" })}.`
                : "No billing period yet."}{" "}
              {plan.price !== "Custom" && plan.id !== "FREE" ? `${plan.price} ${plan.unit}.` : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="relative grid gap-4 sm:grid-cols-2">
            {usage.map((u) => {
              const pct = u.total ? Math.min(100, Math.round((u.used / u.total) * 100)) : 0
              return (
                <div key={u.label} className="flex flex-col gap-2 rounded-lg border border-border bg-card/60 p-3">
                  <div className="flex items-center gap-2 text-body-sm text-muted-foreground"><u.icon className="size-3.5" /> {u.label}</div>
                  <div className="text-body font-medium tabular-nums">{u.used.toLocaleString("en-US")} <span className="text-body-sm font-normal text-muted-foreground">of {u.total ? u.total.toLocaleString("en-US") : "–"}</span></div>
                  <Progress value={pct} className={cn("h-1.5", pct > 85 && "[&>div]:bg-warning")} />
                </div>
              )
            })}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><CreditCard className="size-4" /> Payment and plan changes</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-body-sm text-muted-foreground">Card details, plan changes and seat changes go through the billing portal, which opens here once payments are connected.</p>
            <Button size="sm" variant="outline" disabled><ExternalLink /> Open billing portal</Button>
            {sub && sub.plan !== "FREE" && sub.status !== "CANCELED" && (
              <Button size="sm" variant={sub.cancelAtPeriodEnd ? "outline" : "destructive-soft"} onClick={toggleCancel}>
                <CalendarX /> {sub.cancelAtPeriodEnd ? "Keep subscription" : "Cancel at period end"}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-heading-3">Plans</h2>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((p) => {
            const isCur = p.id === plan.id
            return (
              <div key={p.id} className={cn("relative flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-card", isCur ? "border-primary/60 ring-1 ring-primary/30" : "border-border")}>
                {isCur && <Badge variant="solid" shape="pill" className="absolute -top-2.5 left-5">Current plan</Badge>}
                <div>
                  <div className="text-heading-4">{p.name}</div>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="font-heading text-[28px] leading-none font-semibold tabular-nums">{p.price}</span>
                    <span className="text-caption text-muted-foreground">{p.unit}</span>
                  </div>
                </div>
                <ul className="flex flex-1 flex-col gap-2 text-body-sm">
                  {p.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" />{f}</li>)}
                </ul>
              </div>
            )
          })}
        </div>
      </section>

      <Card>
        <CardHeader><CardTitle>Invoices</CardTitle><CardDescription>Receipts for your records</CardDescription></CardHeader>
        <CardContent className="overflow-x-auto px-0">
          {billing.invoices.length === 0 ? (
            <p className="px-5 pb-2 text-body-sm text-muted-foreground">No invoices yet.</p>
          ) : (
            <table className="w-full min-w-[560px] text-body-sm">
              <thead><tr className="border-b border-border text-left text-caption text-muted-foreground"><th className="px-5 py-2 font-medium">Invoice</th><th className="px-3 py-2 font-medium">Issued</th><th className="px-3 py-2 font-medium">Period</th><th className="px-3 py-2 text-right font-medium">Total</th><th className="px-3 py-2 font-medium">Status</th><th className="px-5 py-2" /></tr></thead>
              <tbody>
                {billing.invoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-border last:border-0">
                    <td className="px-5 py-3 font-mono text-caption">{inv.number}</td>
                    <td className="px-3 py-3 text-muted-foreground">{formatDate(inv.issuedAt, { month: "short", day: "numeric", year: "numeric" })}</td>
                    <td className="px-3 py-3 text-muted-foreground">{inv.periodStart && inv.periodEnd ? `${formatDate(inv.periodStart)} to ${formatDate(inv.periodEnd)}` : "–"}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatCurrency(inv.total, inv.currency.toUpperCase())}</td>
                    <td className="px-3 py-3"><Badge variant={invoiceVariant[inv.status] ?? "neutral"} className="capitalize">{inv.status.toLowerCase()}</Badge></td>
                    <td className="px-5 py-3 text-right"><Button size="icon-sm" variant="ghost" aria-label={`Download ${inv.number}`} onClick={() => download(inv)}>{inv.hostedUrl ? <ExternalLink /> : <Download />}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
      {confirmDialog}
    </div>
  )
}
