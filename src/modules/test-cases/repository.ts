import "server-only";
import type { TenantDb, TenantTx } from "@/server/db/tenant";

/** Latest execution (by executedAt) for each test case. */
export async function latestExecutions(db: TenantDb | TenantTx, testCaseIds: string[]) {
  if (!testCaseIds.length) return new Map<string, { status: string; executedAt: Date | null }>();
  const rows = await db.testExecution.findMany({
    where: { testCaseId: { in: testCaseIds }, executedAt: { not: null } },
    orderBy: [{ testCaseId: "asc" }, { executedAt: "desc" }],
    distinct: ["testCaseId"],
    select: { testCaseId: true, status: true, executedAt: true },
  });
  return new Map(rows.map((r) => [r.testCaseId, { status: r.status, executedAt: r.executedAt }]));
}

/** Load a test case version with its ordered steps. */
export function versionWithSteps(db: TenantDb | TenantTx, testCaseId: string, version: number) {
  return db.testCaseVersion.findFirst({
    where: { testCaseId, version },
    include: { steps: { orderBy: { position: "asc" } } },
  });
}
