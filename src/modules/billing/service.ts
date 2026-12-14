import "server-only";
import type { ServiceContext } from "@/server/auth/session";
import { authorize } from "@/server/auth/authorize";
import { logActivity } from "@/server/activity";
import { NotFoundError } from "@/core/errors";
import { pageWindow, toPage } from "@/server/db/pagination";
import type { ListParams } from "@/shared/types";
import type { SetCancelInput } from "./schemas";

/**
 * Billing overview for Owners: plan, seats used, AI credits and recent invoices.
 * Plan changes and payment go through Stripe Checkout and its webhook (a later phase);
 * this module reads and records what Stripe reports.
 */
export async function getBilling(ctx: ServiceContext) {
  authorize(ctx, "org:manage_billing");
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const [sub, seatsUsed, aiTokens, invoices] = await Promise.all([
    ctx.db.subscription.findFirst(),
    ctx.db.organizationMembership.count({ where: { status: { in: ["ACTIVE", "INVITED"] } } }),
    ctx.db.aIUsage.aggregate({ where: { createdAt: { gte: monthStart } }, _sum: { inputTokens: true, outputTokens: true } }),
    ctx.db.invoice.findMany({ orderBy: { issuedAt: "desc" }, take: 12 }),
  ]);
  return {
    subscription: sub && {
      plan: sub.plan,
      status: sub.status,
      seats: sub.seats,
      aiCreditsMonthly: sub.aiCreditsMonthly,
      currentPeriodStart: sub.currentPeriodStart,
      currentPeriodEnd: sub.currentPeriodEnd,
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    },
    seatsUsed,
    aiCreditsUsed: (aiTokens._sum.inputTokens ?? 0) + (aiTokens._sum.outputTokens ?? 0),
    invoices: invoices.map(invoiceDto),
  };
}

function invoiceDto(i: Awaited<ReturnType<ServiceContext["db"]["invoice"]["findFirst"]>> & object) {
  return {
    id: i.id,
    number: i.number,
    status: i.status,
    currency: i.currency,
    subtotal: i.subtotalCents / 100,
    tax: i.taxCents / 100,
    total: i.totalCents / 100,
    periodStart: i.periodStart,
    periodEnd: i.periodEnd,
    issuedAt: i.issuedAt,
    paidAt: i.paidAt,
    hostedUrl: i.hostedUrl,
  };
}

export async function listInvoices(ctx: ServiceContext, params: ListParams = {}) {
  authorize(ctx, "org:manage_billing");
  const { skip, take } = pageWindow(params);
  const [rows, total] = await Promise.all([
    ctx.db.invoice.findMany({ orderBy: { issuedAt: "desc" }, skip, take }),
    ctx.db.invoice.count(),
  ]);
  return toPage(rows.map(invoiceDto), total, skip, take);
}

export async function setCancelAtPeriodEnd(ctx: ServiceContext, input: SetCancelInput) {
  authorize(ctx, "org:manage_billing");
  const sub = await ctx.db.subscription.findFirst();
  if (!sub) throw new NotFoundError("Subscription");
  await ctx.db.subscription.update({ where: { id: sub.id }, data: { cancelAtPeriodEnd: input.cancelAtPeriodEnd } });
  await logActivity(ctx.db, ctx, {
    action: input.cancelAtPeriodEnd ? "billing.cancel_scheduled" : "billing.cancel_reverted",
    entityType: "Subscription",
    entityId: sub.id,
  });
  return { cancelAtPeriodEnd: input.cancelAtPeriodEnd };
}
