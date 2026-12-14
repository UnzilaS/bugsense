"use client"

import * as React from "react"
import { toast } from "sonner"
import { Check, CreditCard, Download, Sparkles, Users, HardDrive, Zap } from "lucide-react"

import { cn } from "@/lib/utils"
import { formatDate, formatCurrency } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { PageHeader } from "@/components/patterns/primitives"
import { plans, invoices } from "@/mocks/data"
import { downloadCsv } from "@/lib/download"

const SEATS = 26

export function SubscriptionView() {
  const [current, setCurrent] = React.useState("business")
  const [cycle, setCycle] = React.useState<"monthly" | "yearly">("monthly")
  const [changing, setChanging] = React.useState<(typeof plans)[number] | null>(null)
  const [busy, setBusy] = React.useState(false)
  const price = (p: number) => (cycle === "yearly" ? Math.round(p * 0.8) : p)
  const cur = plans.find((p) => p.id === current)!
  const order = plans.map((p) => p.id)

  const usage = [
    { label: "Seats", icon: Users, used: SEATS, total: 30, unit: "" },
    { label: "AI credits", icon: Sparkles, used: 7200, total: 10000, unit: "" },
    { label: "Attachment storage", icon: HardDrive, used: 38, total: 100, unit: " GB" },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Subscription" description="Your plan, usage and invoices." className="pb-0" />

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="relative overflow-hidden xl:col-span-2">
          <div className="pointer-events-none absolute inset-0 bg-brand-glow opacity-60" />
          <CardHeader className="relative">
            <CardTitle className="flex items-center gap-2">{cur.name} plan <Badge variant="default">Current</Badge></CardTitle>
            <CardDescription>{cur.price > 0 ? `${formatCurrency(price(cur.price))} per user / month, billed ${cycle}. Renews ${formatDate("2027-01-01T00:00:00Z", { month: "long", day: "numeric", year: "numeric" })}.` : cur.price === 0 ? "Free forever." : "Custom contract."}</CardDescription>
            <CardAction className="font-heading text-heading-2 tabular-nums">{cur.price > 0 ? formatCurrency(price(cur.price) * SEATS) : "—"}<span className="text-body-sm font-normal text-muted-foreground"> /mo</span></CardAction>
          </CardHeader>
          <CardContent className="relative grid gap-4 sm:grid-cols-3">
            {usage.map((u) => {
              const pct = Math.round((u.used / u.total) * 100)
              return (
                <div key={u.label} className="flex flex-col gap-2 rounded-lg border border-border bg-card/60 p-3">
                  <div className="flex items-center gap-2 text-body-sm text-muted-foreground"><u.icon className="size-3.5" /> {u.label}</div>
                  <div className="text-body font-medium tabular-nums">{u.used.toLocaleString("en-US")}{u.unit} <span className="text-body-sm font-normal text-muted-foreground">of {u.total.toLocaleString("en-US")}{u.unit}</span></div>
                  <Progress value={pct} className={cn("h-1.5", pct > 85 && "[&>div]:bg-warning")} />
                </div>
              )
            })}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><CreditCard className="size-4" /> Payment method</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center gap-3 rounded-lg border border-border p-3">
              <span className="grid h-8 w-12 place-items-center rounded-md bg-elevated font-mono text-caption font-semibold">VISA</span>
              <div className="flex-1"><div className="text-body-sm font-medium">Visa ending 4242</div><div className="text-caption text-muted-foreground">Expires 08/2028</div></div>
            </div>
            <div className="text-caption text-muted-foreground">Billing email: billing@acme.dev</div>
            <Button size="sm" variant="outline" onClick={() => toast("Billing portal", { description: "Card details are managed by the payment provider. This opens once billing is connected." })}>Update payment method</Button>
          </CardContent>
        </Card>
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-heading-3">Plans</h2>
          <Tabs value={cycle} onValueChange={(v) => setCycle(v as "monthly" | "yearly")}>
            <TabsList><TabsTrigger value="monthly">Monthly</TabsTrigger><TabsTrigger value="yearly">Yearly <Badge variant="success" className="ml-1">−20%</Badge></TabsTrigger></TabsList>
          </Tabs>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((p) => {
            const isCur = p.id === current
            const up = order.indexOf(p.id) > order.indexOf(current)
            return (
              <div key={p.id} className={cn("relative flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-card", isCur ? "border-primary/60 ring-1 ring-primary/30" : "border-border")}>
                {p.id === "business" && <Badge variant="solid" shape="pill" className="absolute -top-2.5 left-5">Most popular</Badge>}
                <div>
                  <div className="text-heading-4">{p.name}</div>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="font-heading text-[28px] leading-none font-semibold tabular-nums">{p.price < 0 ? "Custom" : formatCurrency(price(p.price))}</span>
                    {p.price > 0 && <span className="text-caption text-muted-foreground">{p.seats.toLowerCase()}</span>}
                  </div>
                  <div className="mt-1 text-caption text-muted-foreground">{p.price <= 0 ? p.seats : p.ai}</div>
                </div>
                <ul className="flex flex-1 flex-col gap-2 text-body-sm">
                  {p.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" />{f}</li>)}
                </ul>
                {isCur ? (
                  <Button variant="outline" disabled>Current plan</Button>
                ) : p.price < 0 ? (
                  <Button variant="outline" onClick={() => toast.success("Thanks, our team will reach out", { description: "We'll email billing@acme.dev within one business day." })}>Contact sales</Button>
                ) : (
                  <Button variant={up ? "default" : "outline"} onClick={() => setChanging(p)}>{up ? <><Zap /> Upgrade</> : "Downgrade"}</Button>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <Card>
        <CardHeader><CardTitle>Invoices</CardTitle><CardDescription>Download receipts for your records</CardDescription></CardHeader>
        <CardContent className="overflow-x-auto px-0">
          <table className="w-full min-w-[560px] text-body-sm">
            <thead><tr className="border-b border-border text-left text-caption text-muted-foreground"><th className="px-5 py-2 font-medium">Invoice</th><th className="px-3 py-2 font-medium">Date</th><th className="px-3 py-2 font-medium">Seats</th><th className="px-3 py-2 text-right font-medium">Amount</th><th className="px-3 py-2 font-medium">Status</th><th className="px-5 py-2" /></tr></thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-b border-border last:border-0">
                  <td className="px-5 py-3 font-mono text-caption">{inv.id}</td>
                  <td className="px-3 py-3 text-muted-foreground">{formatDate(inv.date, { month: "short", day: "numeric", year: "numeric" })}</td>
                  <td className="px-3 py-3 tabular-nums">{inv.seats}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatCurrency(inv.amount)}</td>
                  <td className="px-3 py-3"><Badge variant={inv.status === "paid" ? "success" : "neutral"} className="capitalize">{inv.status}</Badge></td>
                  <td className="px-5 py-3 text-right"><Button size="icon-sm" variant="ghost" aria-label={`Download ${inv.id}`} onClick={() => { downloadCsv(`${inv.id}.csv`, [["invoice", "date", "seats", "amount_usd", "status"], [inv.id, inv.date.slice(0, 10), inv.seats, inv.amount, inv.status]]); toast.success(`${inv.id} downloaded`) }}><Download /></Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={!!changing} onOpenChange={(v) => !v && setChanging(null)}>
        <DialogContent>
          {changing && (
            <>
              <DialogHeader>
                <DialogTitle>{order.indexOf(changing.id) > order.indexOf(current) ? "Upgrade" : "Downgrade"} to {changing.name}?</DialogTitle>
                <DialogDescription>
                  {changing.price === 0
                    ? "Free supports 3 users and 1 project. Extra members become read-only and AI generation stops at the end of this billing period."
                    : `${SEATS} seats × ${formatCurrency(price(changing.price))} = ${formatCurrency(price(changing.price) * SEATS)} per month, billed ${cycle}. The difference is prorated on your next invoice.`}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setChanging(null)}>Cancel</Button>
                <Button variant={changing.price === 0 ? "destructive" : "default"} loading={busy} onClick={() => { setBusy(true); setTimeout(() => { setBusy(false); setCurrent(changing.id); setChanging(null); toast.success(`You're on ${changing.name}`, { description: "Preview only: no charge was made." }) }, 900) }}>
                  Confirm change
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
