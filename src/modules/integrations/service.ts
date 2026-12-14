import "server-only";
import type { Integration } from "@/generated/prisma/client";
import type { ServiceContext } from "@/server/auth/session";
import { authorize } from "@/server/auth/authorize";
import { logActivity } from "@/server/activity";
import { can } from "@/core/rbac/permissions";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors";
import type { CreateIntegrationInput, UpdateIntegrationInput } from "./schemas";

const SECRET_KEY = /token|secret|password|apikey|api_key|private/i;

function dto(i: Integration, includeConfig: boolean) {
  return {
    id: i.id,
    provider: i.provider,
    name: i.name,
    status: i.status,
    hasCredentials: i.credentialsRef !== null,
    config: includeConfig ? i.config : undefined,
    lastSyncAt: i.lastSyncAt,
    lastError: i.lastError,
    createdAt: i.createdAt,
    updatedAt: i.updatedAt,
  };
}

/** Reject config values that look like secrets; those belong in the secret manager. */
function assertNoSecrets(config: Record<string, unknown> | undefined) {
  for (const key of Object.keys(config ?? {})) {
    if (SECRET_KEY.test(key)) throw new ValidationError(`"${key}" looks like a secret. Store it in the secret manager and pass credentialsRef.`);
  }
}

export async function listIntegrations(ctx: ServiceContext) {
  authorize(ctx, "org:view");
  const rows = await ctx.db.integration.findMany({ orderBy: [{ provider: "asc" }, { name: "asc" }] });
  const admin = can({ orgRole: ctx.actor.orgRole }, "org:manage_integrations");
  return { items: rows.map((r) => dto(r, admin)), canManage: admin };
}

export async function createIntegration(ctx: ServiceContext, input: CreateIntegrationInput) {
  authorize(ctx, "org:manage_integrations");
  assertNoSecrets(input.config);
  const exists = await ctx.db.integration.findFirst({ where: { provider: input.provider, name: input.name } });
  if (exists) throw new ConflictError("An integration with this name already exists.");
  const i = await ctx.db.integration.create({
    data: {
      organizationId: ctx.actor.organizationId,
      provider: input.provider,
      name: input.name,
      config: input.config,
      credentialsRef: input.credentialsRef,
      status: input.credentialsRef ? "CONNECTED" : "DISCONNECTED",
      createdById: ctx.actor.userId,
    },
  });
  await logActivity(ctx.db, ctx, { action: "integration.created", entityType: "Integration", entityId: i.id, summary: `${i.provider} · ${i.name}` });
  return dto(i, true);
}

export async function updateIntegration(ctx: ServiceContext, input: UpdateIntegrationInput) {
  authorize(ctx, "org:manage_integrations");
  assertNoSecrets(input.config);
  const cur = await ctx.db.integration.findFirst({ where: { id: input.integrationId } });
  if (!cur) throw new NotFoundError("Integration");
  const i = await ctx.db.integration.update({
    where: { id: cur.id },
    data: {
      name: input.name,
      config: input.config,
      credentialsRef: input.credentialsRef,
      status: input.status ?? (input.credentialsRef === null ? "DISCONNECTED" : undefined),
      lastError: input.status === "CONNECTED" ? null : undefined,
    },
  });
  await logActivity(ctx.db, ctx, { action: "integration.updated", entityType: "Integration", entityId: i.id, summary: `${i.provider} · ${i.name}` });
  return dto(i, true);
}

export async function deleteIntegration(ctx: ServiceContext, integrationId: string) {
  authorize(ctx, "org:manage_integrations");
  const cur = await ctx.db.integration.findFirst({ where: { id: integrationId } });
  if (!cur) throw new NotFoundError("Integration");
  await ctx.db.integration.delete({ where: { id: cur.id } });
  await logActivity(ctx.db, ctx, { action: "integration.deleted", entityType: "Integration", entityId: cur.id, summary: `${cur.provider} · ${cur.name}` });
  return { id: cur.id };
}
