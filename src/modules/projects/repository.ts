import "server-only";
import type { TenantDb } from "@/server/db/tenant";
import type { Prisma } from "@/generated/prisma/client";

export function projectWhere(userId: string, seeAll: boolean, q?: string, status?: string[]) {
  const where: Prisma.ProjectWhereInput = { deletedAt: null };
  if (!seeAll) where.members = { some: { userId } };
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { key: { contains: q, mode: "insensitive" } },
    ];
  }
  if (status?.length) where.status = { in: status as never };
  return where;
}

/** Counts per project for list cards and dashboards, in a few grouped queries. */
export async function projectStats(db: TenantDb, projectIds: string[]) {
  if (!projectIds.length) return new Map<string, ProjectStats>();
  const live = { projectId: { in: projectIds }, deletedAt: null };
  const [cases, reqs, openDefects, covered, executions] = await Promise.all([
    db.testCase.groupBy({ by: ["projectId"], where: live, _count: { _all: true } }),
    db.requirement.groupBy({ by: ["projectId"], where: live, _count: { _all: true } }),
    db.defect.groupBy({
      by: ["projectId"],
      where: { ...live, status: { notIn: ["CLOSED", "VERIFIED", "WONT_FIX", "DUPLICATE"] } },
      _count: { _all: true },
    }),
    db.requirement.groupBy({
      by: ["projectId"],
      where: { ...live, testCases: { some: {} } },
      _count: { _all: true },
    }),
    db.testExecution.findMany({
      where: {
        testRun: { projectId: { in: projectIds } },
        status: { in: ["PASSED", "FAILED", "BLOCKED"] },
        executedAt: { gte: new Date(Date.now() - 30 * 86_400_000) },
      },
      select: { status: true, testRun: { select: { projectId: true } } },
    }),
  ]);
  const map = new Map<string, ProjectStats>();
  for (const pid of projectIds) {
    map.set(pid, { cases: 0, requirements: 0, openDefects: 0, coveredRequirements: 0, executed: 0, passed: 0 });
  }
  for (const r of cases) map.get(r.projectId)!.cases = r._count._all;
  for (const r of reqs) map.get(r.projectId)!.requirements = r._count._all;
  for (const r of openDefects) map.get(r.projectId)!.openDefects = r._count._all;
  for (const r of covered) map.get(r.projectId)!.coveredRequirements = r._count._all;
  for (const e of executions) {
    const s = map.get(e.testRun.projectId)!;
    s.executed += 1;
    if (e.status === "PASSED") s.passed += 1;
  }
  return map;
}

export type ProjectStats = {
  cases: number;
  requirements: number;
  openDefects: number;
  coveredRequirements: number;
  executed: number;
  passed: number;
};
