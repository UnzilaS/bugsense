import "server-only";
import { prisma } from "@/lib/db";
import { scopeArgs } from "./tenant-scope";

export type TenantContext = {
  userId: string;
  organizationId: string;
};

/**
 * Prisma client scoped to one organization. Every query on a tenant model gets
 * `organizationId` added to its filter (reads, updates, deletes) or data (creates),
 * and a query that names another organization throws.
 * Postgres row-level security is added in Phase 1 as a second layer.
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
