import "server-only";
import type { ServiceContext } from "@/server/auth/session";
import { requireProject } from "@/server/auth/authorize";
import { can } from "@/core/rbac/permissions";
import { projectStats, projectWhere } from "@/modules/projects/repository";

const DAY = 86_400_000;
const OPEN = ["NEW", "TRIAGED", "IN_PROGRESS", "IN_REVIEW", "RESOLVED", "READY_FOR_RETEST", "REOPENED"] as const;

function days(n: number) {
  const out: string[] = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i--) out.push(new Date(today.getTime() - i * DAY).toISOString().slice(0, 10));
  return out;
}
const dayOf = (d: Date) => d.toISOString().slice(0, 10);
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);

/** Quality metrics for one project over the last `days` days. */
export async function getProjectAnalytics(ctx: ServiceContext, projectKey: string, rangeDays = 30) {
  const { project } = await requireProject(ctx, projectKey, "analytics:view");
  const since = new Date(Date.now() - rangeDays * DAY);
  const pid = project.id;
  const [executions, defectsCreated, defectsClosed, bySeverity, byStatus, byModule, stats, resolved] = await Promise.all([
    ctx.db.testExecution.findMany({
      where: { testRun: { projectId: pid }, executedAt: { gte: since } },
      select: { status: true, executedAt: true, durationSec: true, testCaseId: true },
    }),
    ctx.db.defect.findMany({ where: { projectId: pid, deletedAt: null, createdAt: { gte: since } }, select: { createdAt: true } }),
    ctx.db.defect.findMany({ where: { projectId: pid, deletedAt: null, closedAt: { gte: since } }, select: { closedAt: true } }),
    ctx.db.defect.groupBy({ by: ["severity"], where: { projectId: pid, deletedAt: null, status: { in: [...OPEN] } }, _count: { _all: true } }),
    ctx.db.defect.groupBy({ by: ["status"], where: { projectId: pid, deletedAt: null }, _count: { _all: true } }),
    ctx.db.defect.groupBy({ by: ["module"], where: { projectId: pid, deletedAt: null, status: { in: [...OPEN] } }, _count: { _all: true } }),
    projectStats(ctx.db, [pid]),
    ctx.db.defect.findMany({
      where: { projectId: pid, deletedAt: null, resolvedAt: { gte: since } },
      select: { createdAt: true, resolvedAt: true },
    }),
  ]);

  const axis = days(rangeDays);
  const execByDay = new Map(axis.map((d) => [d, { passed: 0, failed: 0, blocked: 0, skipped: 0 }]));
  const failsByCase = new Map<string, number>();
  for (const e of executions) {
    const row = e.executedAt && execByDay.get(dayOf(e.executedAt));
    if (!row) continue;
    if (e.status === "PASSED") row.passed++;
    else if (e.status === "FAILED") {
      row.failed++;
      failsByCase.set(e.testCaseId, (failsByCase.get(e.testCaseId) ?? 0) + 1);
    } else if (e.status === "BLOCKED") row.blocked++;
    else if (e.status === "SKIPPED") row.skipped++;
  }
  const defByDay = new Map(axis.map((d) => [d, { opened: 0, closed: 0 }]));
  for (const d of defectsCreated) {
    const row = defByDay.get(dayOf(d.createdAt));
    if (row) row.opened++;
  }
  for (const d of defectsClosed) {
    const row = d.closedAt && defByDay.get(dayOf(d.closedAt));
    if (row) row.closed++;
  }
  const topIds = [...failsByCase.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const topCases = topIds.length
    ? await ctx.db.testCase.findMany({ where: { id: { in: topIds.map(([id]) => id) } }, select: { id: true, key: true, title: true } })
    : [];
  const s = stats.get(pid)!;
  const done = executions.filter((e) => ["PASSED", "FAILED", "BLOCKED"].includes(e.status));
  const passed = done.filter((e) => e.status === "PASSED").length;
  const mttrHours = resolved.length
    ? Math.round(resolved.reduce((a, d) => a + (d.resolvedAt!.getTime() - d.createdAt.getTime()), 0) / resolved.length / 36e5)
    : null;
  return {
    project: { key: project.key, name: project.name },
    rangeDays,
    summary: {
      testCases: s.cases,
      requirements: s.requirements,
      requirementCoverage: pct(s.coveredRequirements, s.requirements),
      executions: executions.length,
      passRate: pct(passed, done.length),
      openDefects: s.openDefects,
      meanTimeToResolveHours: mttrHours,
      avgExecutionSec: executions.length
        ? Math.round(executions.reduce((a, e) => a + (e.durationSec ?? 0), 0) / executions.length)
        : null,
    },
    executionTrend: axis.map((day) => {
      const r = execByDay.get(day)!;
      return { day, ...r, passRate: pct(r.passed, r.passed + r.failed + r.blocked) };
    }),
    defectTrend: axis.map((day) => ({ day, ...defByDay.get(day)! })),
    openDefectsBySeverity: bySeverity.map((r) => ({ severity: r.severity, count: r._count._all })),
    defectsByStatus: byStatus.map((r) => ({ status: r.status, count: r._count._all })),
    openDefectsByModule: byModule.map((r) => ({ module: r.module ?? "Unassigned", count: r._count._all })),
    topFailingCases: topIds.map(([id, failures]) => {
      const c = topCases.find((x) => x.id === id);
      return { key: c?.key ?? "", title: c?.title ?? "", failures };
    }),
  };
}

/** Organization dashboard: one card per visible project plus org totals. */
export async function getOrgDashboard(ctx: ServiceContext) {
  const seeAll = can({ orgRole: ctx.actor.orgRole }, "org:manage_settings");
  const projects = await ctx.db.project.findMany({
    where: projectWhere(ctx.actor.userId, seeAll),
    orderBy: { name: "asc" },
    select: { id: true, key: true, name: true, status: true, color: true },
  });
  const stats = await projectStats(ctx.db, projects.map((p) => p.id));
  const since = new Date(Date.now() - 14 * DAY);
  const [activeRuns, criticalOpen, recentExecutions] = await Promise.all([
    ctx.db.testRun.count({ where: { projectId: { in: projects.map((p) => p.id) }, status: "IN_PROGRESS" } }),
    ctx.db.defect.count({
      where: { projectId: { in: projects.map((p) => p.id) }, deletedAt: null, status: { in: [...OPEN] }, severity: { in: ["BLOCKER", "CRITICAL"] } },
    }),
    ctx.db.testExecution.findMany({
      where: { testRun: { projectId: { in: projects.map((p) => p.id) } }, executedAt: { gte: since }, status: { in: ["PASSED", "FAILED", "BLOCKED"] } },
      select: { status: true, executedAt: true },
    }),
  ]);
  const axis = days(14);
  const trend = axis.map((day) => {
    const rows = recentExecutions.filter((e) => e.executedAt && dayOf(e.executedAt) === day);
    return { day, executed: rows.length, passRate: pct(rows.filter((r) => r.status === "PASSED").length, rows.length) };
  });
  const cards = projects.map((p) => {
    const s = stats.get(p.id)!;
    return {
      key: p.key,
      name: p.name,
      status: p.status,
      color: p.color,
      testCases: s.cases,
      openDefects: s.openDefects,
      passRate: pct(s.passed, s.executed),
      requirementCoverage: pct(s.coveredRequirements, s.requirements),
    };
  });
  const tot = [...stats.values()].reduce(
    (a, s) => ({ cases: a.cases + s.cases, open: a.open + s.openDefects, executed: a.executed + s.executed, passed: a.passed + s.passed, reqs: a.reqs + s.requirements, covered: a.covered + s.coveredRequirements }),
    { cases: 0, open: 0, executed: 0, passed: 0, reqs: 0, covered: 0 },
  );
  return {
    totals: {
      projects: projects.length,
      testCases: tot.cases,
      openDefects: tot.open,
      criticalOpenDefects: criticalOpen,
      activeRuns,
      passRate30d: pct(tot.passed, tot.executed),
      requirementCoverage: pct(tot.covered, tot.reqs),
    },
    executionTrend: trend,
    projects: cards,
  };
}
