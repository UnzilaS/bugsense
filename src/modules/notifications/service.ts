import "server-only";
import type { NotificationType, Prisma } from "@/generated/prisma/client";
import type { ServiceContext } from "@/server/auth/session";
import { filterList, pageWindow, toPage } from "@/server/db/pagination";
import { userRefs } from "@/server/users";
import type { ListParams } from "@/shared/types";
import type { MarkReadInput } from "./schemas";

/** The signed-in user's notifications in the current organization. Filters: unread=true, type. */
export async function listNotifications(ctx: ServiceContext, params: ListParams = {}) {
  const where: Prisma.NotificationWhereInput = { userId: ctx.actor.userId };
  if (params.filters?.unread === "true") where.readAt = null;
  const types = filterList(params.filters?.type) as NotificationType[] | undefined;
  if (types) where.type = { in: types };
  const { skip, take } = pageWindow(params);
  const [rows, total] = await Promise.all([
    ctx.db.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip, take }),
    ctx.db.notification.count({ where }),
  ]);
  const refs = await userRefs(rows.map((r) => r.actorId));
  const items = rows.map((n) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body,
    href: n.href,
    actor: n.actorId ? refs.get(n.actorId) ?? null : null,
    entityType: n.entityType,
    entityId: n.entityId,
    read: n.readAt !== null,
    createdAt: n.createdAt,
  }));
  return toPage(items, total, skip, take);
}

export async function unreadCount(ctx: ServiceContext) {
  return { count: await ctx.db.notification.count({ where: { userId: ctx.actor.userId, readAt: null } }) };
}

export async function markRead(ctx: ServiceContext, input: MarkReadInput) {
  const { count } = await ctx.db.notification.updateMany({
    where: { id: { in: input.ids }, userId: ctx.actor.userId, readAt: null },
    data: { readAt: new Date() },
  });
  return { updated: count };
}

export async function markAllRead(ctx: ServiceContext) {
  const { count } = await ctx.db.notification.updateMany({
    where: { userId: ctx.actor.userId, readAt: null },
    data: { readAt: new Date() },
  });
  return { updated: count };
}
