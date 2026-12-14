import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { z } from "zod";
import type { ServiceContext } from "@/server/auth/session";
import { addToProject, createTestOrg, hasDb, type TestOrg } from "./fixtures";

/**
 * The QA lifecycle end to end against a real database:
 * requirement → test cases → plan → run → execution → defect workflow →
 * regression suite → AI drafts → notifications, tasks, analytics, activity.
 * Inputs go through the same Zod schemas the API uses.
 */
describe.skipIf(!hasDb)("QA lifecycle", () => {
  let org: TestOrg;
  let owner: ServiceContext, lead: ServiceContext, qa: ServiceContext, dev: ServiceContext, viewer: ServiceContext;
  let m: {
    projects: typeof import("@/modules/projects/service");
    requirements: typeof import("@/modules/requirements/service");
    reqSchemas: typeof import("@/modules/requirements/schemas");
    cases: typeof import("@/modules/test-cases/service");
    caseSchemas: typeof import("@/modules/test-cases/schemas");
    plans: typeof import("@/modules/test-plans/service");
    planSchemas: typeof import("@/modules/test-plans/schemas");
    runs: typeof import("@/modules/test-runs/service");
    runSchemas: typeof import("@/modules/test-runs/schemas");
    defects: typeof import("@/modules/defects/service");
    defectSchemas: typeof import("@/modules/defects/schemas");
    regression: typeof import("@/modules/regression/service");
    regressionSchemas: typeof import("@/modules/regression/schemas");
    ai: typeof import("@/modules/ai/service");
    aiSchemas: typeof import("@/modules/ai/schemas");
    notifications: typeof import("@/modules/notifications/service");
    tasks: typeof import("@/modules/tasks/service");
    analytics: typeof import("@/modules/analytics/service");
    activity: typeof import("@/modules/activity/service");
  };
  const parse = <S extends z.ZodType>(schema: S, input: unknown): z.infer<S> => schema.parse(input);

  beforeAll(async () => {
    m = {
      projects: await import("@/modules/projects/service"),
      requirements: await import("@/modules/requirements/service"),
      reqSchemas: await import("@/modules/requirements/schemas"),
      cases: await import("@/modules/test-cases/service"),
      caseSchemas: await import("@/modules/test-cases/schemas"),
      plans: await import("@/modules/test-plans/service"),
      planSchemas: await import("@/modules/test-plans/schemas"),
      runs: await import("@/modules/test-runs/service"),
      runSchemas: await import("@/modules/test-runs/schemas"),
      defects: await import("@/modules/defects/service"),
      defectSchemas: await import("@/modules/defects/schemas"),
      regression: await import("@/modules/regression/service"),
      regressionSchemas: await import("@/modules/regression/schemas"),
      ai: await import("@/modules/ai/service"),
      aiSchemas: await import("@/modules/ai/schemas"),
      notifications: await import("@/modules/notifications/service"),
      tasks: await import("@/modules/tasks/service"),
      analytics: await import("@/modules/analytics/service"),
      activity: await import("@/modules/activity/service"),
    };
    org = await createTestOrg("Lifecycle Org");
    owner = await org.ctxFor("OWNER");
    lead = await org.ctxFor("MEMBER");
    qa = await org.ctxFor("MEMBER");
    dev = await org.ctxFor("MEMBER");
    viewer = await org.ctxFor("VIEWER");
    await m.projects.createProject(owner, { key: "PAY", name: "Payments" });
    await addToProject(owner, "PAY", lead, "QA_LEAD");
    await addToProject(owner, "PAY", qa, "QA_ENGINEER");
    await addToProject(owner, "PAY", dev, "DEVELOPER");
    await addToProject(owner, "PAY", viewer, "VIEWER");
  });
  afterAll(async () => {
    await org?.cleanup();
  });

  it("versions requirements and flags linked cases for review", async () => {
    const r = await m.requirements.createRequirement(
      lead,
      parse(m.reqSchemas.createRequirementSchema, {
        projectKey: "PAY",
        title: "Refund a captured payment partially",
        acceptanceCriteria: ["Partial refund succeeds", "Over-refund is rejected"],
        module: "Refunds",
      }),
    );
    expect(r.key).toBe("PAY-R-1");

    const tc = await m.cases.createTestCase(
      qa,
      parse(m.caseSchemas.createTestCaseSchema, {
        projectKey: "PAY",
        title: "Partial refund succeeds",
        steps: [
          { action: "Capture €100", expectedResult: "Charge captured" },
          { action: "Refund €40", expectedResult: "Refund succeeds; €60 remains" },
        ],
        priority: "HIGH",
        status: "READY",
        module: "Refunds",
        requirementKeys: ["PAY-R-1"],
      }),
    );
    expect(tc.key).toBe("PAY-TC-1");

    const upd = await m.requirements.updateRequirement(
      lead,
      parse(m.reqSchemas.updateRequirementSchema, {
        projectKey: "PAY",
        key: "PAY-R-1",
        acceptanceCriteria: ["Partial refund succeeds", "Over-refund is rejected", "Refund is audited"],
        changeNote: "Added audit criterion",
      }),
    );
    expect(upd).toMatchObject({ version: 2, newVersion: true });
    const detail = await m.cases.getTestCase(qa, "PAY", "PAY-TC-1");
    expect(detail.needsReview).toBe(true);

    const req = await m.requirements.getRequirement(viewer, "PAY", "PAY-R-1");
    expect(req.version).toBe(2);
    expect(req.versions).toHaveLength(2);

    // Viewers read but cannot write.
    await expect(
      m.requirements.createRequirement(viewer, parse(m.reqSchemas.createRequirementSchema, { projectKey: "PAY", title: "Nope nope" })),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // Content edit to a case creates version 2 and clears review.
    const v2 = await m.cases.updateTestCase(
      qa,
      parse(m.caseSchemas.updateTestCaseSchema, {
        projectKey: "PAY",
        key: "PAY-TC-1",
        steps: [
          { action: "Capture €100", expectedResult: "Charge captured" },
          { action: "Refund €40", expectedResult: "Refund succeeds; €60 remains" },
          { action: "Open audit log", expectedResult: "Refund entry exists" },
        ],
        needsReview: false,
      }),
    );
    expect(v2).toMatchObject({ version: 2, newVersion: true });
  });

  let runId: string;
  let executionId: string;

  it("plans, runs and records an execution with step results", async () => {
    await m.cases.createTestCase(
      qa,
      parse(m.caseSchemas.createTestCaseSchema, {
        projectKey: "PAY",
        title: "Over-refund is rejected",
        steps: [{ action: "Refund €200 of €100", expectedResult: "422 with clear error" }],
        type: "NEGATIVE",
        status: "READY",
        module: "Refunds",
      }),
    );
    // Only QA leads manage plans.
    await expect(
      m.plans.createTestPlan(qa, parse(m.planSchemas.createTestPlanSchema, { projectKey: "PAY", name: "Nope" })),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const plan = await m.plans.createTestPlan(
      lead,
      parse(m.planSchemas.createTestPlanSchema, {
        projectKey: "PAY",
        name: "v4.12 release",
        release: "v4.12",
        testCaseKeys: ["PAY-TC-1", "PAY-TC-2"],
      }),
    );
    expect(plan.key).toBe("PAY-TP-1");
    await m.plans.addPlanCases(
      lead,
      parse(m.planSchemas.planCasesSchema, { projectKey: "PAY", key: "PAY-TP-1", testCaseKeys: ["PAY-TC-1"], assigneeId: qa.actor.userId }),
    );

    const run = await m.runs.createTestRun(
      lead,
      parse(m.runSchemas.createTestRunSchema, { projectKey: "PAY", planKey: "PAY-TP-1", environment: "Staging" }),
    );
    expect(run.executions).toBe(2);
    runId = run.id;

    const detail = await m.runs.getTestRun(qa, runId);
    const mine = detail.executions.find((e: { assignee: { id: string } | null }) => e.assignee?.id === qa.actor.userId);
    expect(mine).toBeTruthy();
    executionId = mine!.id;

    const exec = await m.runs.getExecution(qa, executionId);
    expect(exec.steps).toHaveLength(3); // snapshot of version 2

    // A developer cannot execute tests.
    await expect(
      m.runs.recordExecution(dev, parse(m.runSchemas.recordExecutionSchema, { executionId, status: "PASSED" })),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const res = await m.runs.recordExecution(
      qa,
      parse(m.runSchemas.recordExecutionSchema, {
        executionId,
        steps: exec.steps.map((s: { id: string }, i: number) => ({ stepId: s.id, status: i === 2 ? "FAILED" : "PASSED" })),
        actualResult: "No audit entry",
        durationSec: 120,
      }),
    );
    expect(res.status).toBe("FAILED");
    const after = await m.runs.getTestRun(lead, runId);
    expect(after.status).toBe("IN_PROGRESS");
  });

  it("runs the defect workflow with role-based transitions", async () => {
    const d = await m.defects.createDefect(
      qa,
      parse(m.defectSchemas.createDefectSchema, {
        projectKey: "PAY",
        title: "Refund not written to audit log",
        severity: "CRITICAL",
        priority: "HIGH",
        executionId,
        testCaseKey: "PAY-TC-1",
        requirementKey: "PAY-R-1",
        assigneeId: dev.actor.userId,
      }),
    );
    expect(d).toMatchObject({ key: "PAY-D-1", status: "TRIAGED" });

    const upd = (ctx: ServiceContext, status: string) =>
      m.defects.updateDefect(ctx, parse(m.defectSchemas.updateDefectSchema, { projectKey: "PAY", key: "PAY-D-1", status }));

    await expect(upd(qa, "CLOSED")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await upd(dev, "IN_PROGRESS");
    await upd(dev, "RESOLVED");
    await upd(qa, "READY_FOR_RETEST");
    await upd(qa, "VERIFIED");
    const closed = await upd(qa, "CLOSED");
    expect(closed.status).toBe("CLOSED");

    await m.defects.addComment(
      dev,
      parse(m.defectSchemas.addCommentSchema, { projectKey: "PAY", key: "PAY-D-1", body: "Fixed in build 4.12.1", mentions: [qa.actor.userId] }),
    );
    await m.defects.addAttachment(
      qa,
      parse(m.defectSchemas.addAttachmentSchema, { projectKey: "PAY", key: "PAY-D-1", fileName: "trace.png", mimeType: "image/png", sizeBytes: 2048 }),
    );
    const full = await m.defects.getDefect(viewer, "PAY", "PAY-D-1");
    expect(full.comments).toHaveLength(1);
    expect(full.attachments).toHaveLength(1);
    expect(full.attachments[0]).not.toHaveProperty("storageKey"); // storage paths stay server-side

    // QA was mentioned and the reporter is notified; unread count reflects it.
    const unread = await m.notifications.unreadCount(qa);
    expect(unread.count).toBeGreaterThan(0);
    const list = await m.notifications.listNotifications(qa, { filters: { unread: "true" } });
    await m.notifications.markRead(qa, { ids: [list.items[0]!.id] });
    expect((await m.notifications.unreadCount(qa)).count).toBe(unread.count - 1);
    await m.notifications.markAllRead(qa);
    expect((await m.notifications.unreadCount(qa)).count).toBe(0);

    // Soft delete hides it.
    await m.defects.deleteDefect(lead, "PAY", "PAY-D-1");
    await expect(m.defects.getDefect(lead, "PAY", "PAY-D-1")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("builds static and rule-based regression suites and runs them", async () => {
    const s = await m.regression.createSuite(
      lead,
      parse(m.regressionSchemas.createSuiteSchema, { projectKey: "PAY", name: "Refunds smoke", testCaseKeys: ["PAY-TC-1"] }),
    );
    expect(s.caseCount).toBe(1);
    const rb = await m.regression.createSuite(
      lead,
      parse(m.regressionSchemas.createSuiteSchema, { projectKey: "PAY", name: "Refunds rule", kind: "RULE_BASED", rule: { modules: ["Refunds"] } }),
    );
    expect(rb.caseCount).toBe(2);
    await expect(
      m.regression.createSuite(lead, parse(m.regressionSchemas.createSuiteSchema, { projectKey: "PAY", name: "Refunds smoke" })),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const run = await m.runs.createTestRun(
      lead,
      parse(m.runSchemas.createTestRunSchema, { projectKey: "PAY", regressionSuiteId: rb.id, assigneeId: qa.actor.userId }),
    );
    expect(run.executions).toBe(2);
    const suite = await m.regression.getSuite(viewer, "PAY", rb.id);
    expect(suite.cases).toHaveLength(2);
    expect(suite.runs).toHaveLength(1);
  });

  it("turns accepted AI drafts into linked test cases, once", async () => {
    const g = await m.ai.requestGeneration(
      qa,
      parse(m.aiSchemas.requestGenerationSchema, { projectKey: "PAY", kind: "TEST_CASES", requirementKey: "PAY-R-1" }),
    );
    expect(g.status).toBe("PENDING");
    await expect(
      m.ai.requestGeneration(dev, parse(m.aiSchemas.requestGenerationSchema, { projectKey: "PAY", kind: "TEST_CASES", instructions: "x" })),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await m.ai.completeGeneration(qa, g.id, {
      model: "claude-opus-5-5",
      output: {
        items: [
          { title: "Refund in a different currency", steps: [{ action: "Refund in USD", expectedResult: "Rejected" }] },
          { title: "Refund after payout settled", steps: [{ action: "Refund settled charge", expectedResult: "Succeeds" }] },
          { title: "Refund zero amount", steps: [{ action: "Refund 0", expectedResult: "Rejected" }] },
        ],
      },
      usage: { inputTokens: 1000, outputTokens: 500, costMicroUsd: BigInt(14_000) },
    });

    const tasksBefore = await m.tasks.getMyTasks(qa);
    expect(tasksBefore.counts.aiReviews).toBe(1);

    const review = await m.ai.reviewDrafts(
      qa,
      parse(m.aiSchemas.reviewDraftsSchema, { projectKey: "PAY", generationId: g.id, accept: [0, 1], reject: [2], edits: { "1": { priority: "CRITICAL" } } }),
    );
    expect(review.created.map((c) => c.key)).toEqual(["PAY-TC-3", "PAY-TC-4"]);
    const accepted = await m.cases.getTestCase(qa, "PAY", "PAY-TC-4");
    expect(accepted.source).toBe("AI");
    expect(accepted.priority).toBe("CRITICAL");

    await expect(
      m.ai.reviewDrafts(qa, parse(m.aiSchemas.reviewDraftsSchema, { projectKey: "PAY", generationId: g.id, accept: [0] })),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    const gen = await m.ai.getGeneration(qa, "PAY", g.id);
    expect(gen).toMatchObject({ status: "PARTIALLY_ACCEPTED", itemsAccepted: 2, itemsProduced: 3 });
    await m.ai.updateGeneration(qa, parse(m.aiSchemas.updateGenerationSchema, { projectKey: "PAY", generationId: g.id, pinned: true, saved: true }));
    const saved = await m.ai.listGenerations(qa, "PAY", { filters: { saved: "true" } });
    expect(saved.items.map((x) => x.id)).toContain(g.id);

    // Usage is visible to owners only.
    const usage = await m.ai.getUsageSummary(owner);
    expect(usage.calls).toBe(1);
    expect(usage.costUsd).toBeCloseTo(0.01, 2);
    await expect(m.ai.getUsageSummary(qa)).rejects.toMatchObject({ code: "FORBIDDEN" });

    // Conversations are private to their author.
    const conv = await m.ai.createConversation(qa, parse(m.aiSchemas.createConversationSchema, { projectKey: "PAY", message: "Hi" }));
    await m.ai.addMessage(qa, { conversationId: conv.id, content: "What is missing?" });
    expect((await m.ai.getConversation(qa, conv.id)).messages).toHaveLength(2);
    await expect(m.ai.getConversation(lead, conv.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("reports analytics, activity and tasks", async () => {
    const a = await m.analytics.getProjectAnalytics(viewer, "PAY", 30);
    expect(a.summary.testCases).toBe(4);
    expect(a.summary.executions).toBe(1);
    expect(a.summary.passRate).toBe(0);
    expect(a.executionTrend).toHaveLength(30);

    const dash = await m.analytics.getOrgDashboard(owner);
    expect(dash.totals.projects).toBe(1);

    const feed = await m.activity.listActivity(lead, { filters: { project: "PAY" } });
    expect(feed.total).toBeGreaterThan(5);
    const actions = feed.items.map((x) => x.action);
    expect(actions).toContain("ai.drafts_reviewed");

    const t = await m.tasks.getMyTasks(qa);
    expect(t.counts.executions).toBeGreaterThan(0);
  });
});
