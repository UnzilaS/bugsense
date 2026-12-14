import "server-only";
import { prisma } from "@/server/db/client";
import { scopeArgs } from "@/core/tenancy/tenant-scope";

export type TenantContext = {
  userId: string;
  organizationId: string;
};

/**
 * Prisma client scoped to one organization. Every query on a tenant model gets
 * `organizationId` added to its filter (reads, updates, deletes) or data (creates),
 * and a query that names another organization throws.
 * Composite foreign keys in the schema stop cross-organization links at the database level.
 */
export function forTenant(ctx: TenantContext) {
  return prisma.$extends({
    name: "tenant-scope",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const scoped = scopeArgs(model, operation, args as never, ctx.organizationId);
          return query(scoped as typeof args);
        },
      },
    },
  });
}

export type TenantDb = ReturnType<typeof forTenant>;
/** The client inside `db.$transaction(async (tx) => ...)`. */
export type TenantTx = Parameters<Parameters<TenantDb["$transaction"]>[0]>[0];
