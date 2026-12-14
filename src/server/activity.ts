import "server-only";
import type { NotificationType } from "@/generated/prisma/client";
import type { ServiceContext } from "@/server/auth/session";
import type { TenantDb, TenantTx } from "@/server/db/tenant";

type Db = TenantDb | TenantTx;

export type ActivityInput = {
  action: string;
  entityType: string;
  entityId?: string;
  entityKey?: string;
  projectId?: string;
  summary?: string;
  metadata?: Record<string, unknown>;
};

/** Append to the organization's activity/audit log. */
export async function logActivity(db: Db, ctx: ServiceContext, input: ActivityInput) {
  await db.activityLog.create({
    data: {
      organizationId: ctx.actor.organizationId,
      actorId: ctx.actor.userId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      entityKey: input.entityKey,
      projectId: input.projectId,
      summary: input.summary,
      metadata: (input.metadata ?? {}) as object,
    },
  });
}

/** Notify a user, unless they are the one acting. */
export async function notify(
  db: Db,
  ctx: ServiceContext,
  input: {
    userId: string | null | undefined;
    type: NotificationType;
    title: string;
    body?: string;
    href?: string;
    entityType?: string;
    entityId?: string;
  },
) {
  if (!input.userId || input.userId === ctx.actor.userId) return;
  await db.notification.create({
    data: {
      organizationId: ctx.actor.organizationId,
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      href: input.href,
      actorId: ctx.actor.userId,
      entityType: input.entityType,
      entityId: input.entityId,
    },
  });
}
