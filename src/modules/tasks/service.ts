import "server-only";
import type { ServiceContext } from "@/server/auth/session";
import { myOpenExecutions } from "@/modules/test-runs/service";
import { myOpenDefects } from "@/modules/defects/service";
import { pendingReviews } from "@/modules/ai/service";

/**
 * "My work" inbox. There is no Task table: tasks are derived from executions assigned
 * to me, open defects assigned to me, and AI drafts I asked for that still need review.
 */
export async function getMyTasks(ctx: ServiceContext) {
  const [executions, defects, reviews] = await Promise.all([
    myOpenExecutions(ctx),
    myOpenDefects(ctx),
    pendingReviews(ctx),
  ]);
  const items = [
    ...executions.map((e) => ({
      kind: "execution" as const,
      id: e.executionId,
      title: `Execute ${e.caseKey}: ${e.title}`,
      projectKey: e.projectKey,
      priority: e.priority,
      status: e.status,
      href: `/projects/${e.projectKey}/runs/${e.run.id}/execute/${e.executionId}`,
    })),
    ...defects.map((d) => ({
      kind: "defect" as const,
      id: d.key,
      title: `${d.key}: ${d.title}`,
      projectKey: d.projectKey,
      priority: d.priority,
      status: d.status,
      href: `/projects/${d.projectKey}/defects/${d.key}`,
    })),
    ...reviews.map((r) => ({
      kind: "ai_review" as const,
      id: r.id,
      title: `Review ${r.pending} AI drafts: ${r.title}`,
      projectKey: r.project.key,
      priority: "MEDIUM" as const,
      status: "PENDING_REVIEW",
      href: `/projects/${r.project.key}/ai/generations/${r.id}`,
    })),
  ];
  return {
    counts: { executions: executions.length, defects: defects.length, aiReviews: reviews.length, total: items.length },
    items,
  };
}
