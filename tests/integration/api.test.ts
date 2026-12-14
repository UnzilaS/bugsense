import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { addToProject, createTestOrg, hasDb, type TestOrg } from "./fixtures";
import type { ServiceContext } from "@/server/auth/session";

/**
 * Calls the real Route Handlers, the way an HTTP client would, with the real
 * session resolution. Only the identity provider and request headers are stubbed:
 * `signedInAs` picks who is calling.
 */
let currentEmail: string | null = null;
let orgHeader: string | null = null;
vi.mock("@/server/auth/identity", () => ({
  getIdentity: async () => {
    const { UnauthenticatedError } = await import("@/core/errors");
    if (!currentEmail) throw new UnauthenticatedError();
    return { kind: "dev", email: currentEmail };
  },
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(orgHeader ? { "x-bugsense-org": orgHeader } : {}),
  cookies: async () => ({ get: () => undefined }),
}));

const signedInAs = (ctx: ServiceContext | null, org?: string) => {
  currentEmail = ctx?.actor.email ?? null;
  orgHeader = org ?? ctx?.actor.organizationSlug ?? null;
};
type Handler<P> = (req: Request, c: { params: Promise<P> }) => Promise<Response>;
async function call<P>(handler: Handler<P>, method: string, path: string, params: P = {} as P, body?: unknown) {
  const res = await handler(
    new Request(`http://localhost/api/v1${path}`, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve(params) },
  );
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

describe.skipIf(!hasDb)("REST API: authentication, authorization and tenant isolation", () => {
  let a: TestOrg, b: TestOrg;
  let ownerA: ServiceContext, viewerA: ServiceContext, memberA: ServiceContext, adminA: ServiceContext, ownerB: ServiceContext;
  let r: {
    projects: typeof import("@/app/api/v1/projects/route");
    project: typeof import("@/app/api/v1/projects/[projectKey]/route");
    defects: typeof import("@/app/api/v1/projects/[projectKey]/defects/route");
    defect: typeof import("@/app/api/v1/projects/[projectKey]/defects/[key]/route");
    cases: typeof import("@/app/api/v1/projects/[projectKey]/test-cases/route");
    plans: typeof import("@/app/api/v1/projects/[projectKey]/test-plans/route");
    runs: typeof import("@/app/api/v1/projects/[projectKey]/runs/route");
    run: typeof import("@/app/api/v1/runs/[runId]/route");
    execution: typeof import("@/app/api/v1/executions/[executionId]/route");
    integrations: typeof import("@/app/api/v1/integrations/route");
    integration: typeof import("@/app/api/v1/integrations/[integrationId]/route");
    billing: typeof import("@/app/api/v1/billing/route");
    me: typeof import("@/app/api/v1/me/route");
    tasks: typeof import("@/app/api/v1/tasks/route");
    notifications: typeof import("@/app/api/v1/notifications/route");
    webhook: typeof import("@/app/api/webhooks/clerk/route");
  };

  beforeAll(async () => {
    r = {
      projects: await import("@/app/api/v1/projects/route"),
      project: await import("@/app/api/v1/projects/[projectKey]/route"),
      defects: await import("@/app/api/v1/projects/[projectKey]/defects/route"),
      defect: await import("@/app/api/v1/projects/[projectKey]/defects/[key]/route"),
      cases: await import("@/app/api/v1/projects/[projectKey]/test-cases/route"),
      plans: await import("@/app/api/v1/projects/[projectKey]/test-plans/route"),
      runs: await import("@/app/api/v1/projects/[projectKey]/runs/route"),
      run: await import("@/app/api/v1/runs/[runId]/route"),
      execution: await import("@/app/api/v1/executions/[executionId]/route"),
      integrations: await import("@/app/api/v1/integrations/route"),
      integration: await import("@/app/api/v1/integrations/[integrationId]/route"),
      billing: await import("@/app/api/v1/billing/route"),
      me: await import("@/app/api/v1/me/route"),
      tasks: await import("@/app/api/v1/tasks/route"),
      notifications: await import("@/app/api/v1/notifications/route"),
      webhook: await import("@/app/api/webhooks/clerk/route"),
    };
    a = await createTestOrg("API Org A");
    b = await createTestOrg("API Org B");
    ownerA = await a.ctxFor("OWNER");
    adminA = await a.ctxFor("ADMIN");
    memberA = await a.ctxFor("MEMBER");
    viewerA = await a.ctxFor("VIEWER");
    ownerB = await b.ctxFor("OWNER");
  });
  afterAll(async () => {
    await a?.cleanup();
    await b?.cleanup();
  });

  it("rejects unauthenticated requests on every kind of route", async () => {
    signedInAs(null);
    expect((await call(r.projects.GET, "GET", "/projects")).status).toBe(401);
    expect((await call(r.projects.POST, "POST", "/projects", {}, { key: "X1", name: "x" })).status).toBe(401);
    const res = await call(r.me.GET, "GET", "/me");
    expect(res).toEqual({ status: 401, body: { error: { code: "UNAUTHENTICATED", message: expect.any(String) } } });
  });

  let runId: string;
  let executionId: string;

  it("performs real CRUD over HTTP", async () => {
    signedInAs(ownerA);
    const created = await call(r.projects.POST, "POST", "/projects", {}, { key: "web", name: "Web App" });
    expect(created.status).toBe(201);
    expect(created.body.data.key).toBe("WEB");

    const tc = await call(r.cases.POST, "POST", "/projects/WEB/test-cases", { projectKey: "WEB" }, {
      title: "Login works",
      status: "READY",
      steps: [{ action: "Sign in", expectedResult: "Dashboard shows" }],
    });
    expect(tc.status).toBe(201);
    expect(tc.body.data.key).toBe("WEB-TC-1");

    const plan = await call(r.plans.POST, "POST", "/projects/WEB/test-plans", { projectKey: "WEB" }, { name: "Smoke", testCaseKeys: ["WEB-TC-1"] });
    expect(plan.status).toBe(201);
    const run = await call(r.runs.POST, "POST", "/projects/WEB/runs", { projectKey: "WEB" }, { planKey: plan.body.data.key });
    expect(run.status).toBe(201);
    runId = run.body.data.id;
    const detail = await call(r.run.GET, "GET", `/runs/${runId}`, { runId });
    executionId = detail.body.data.executions[0].id;
    const rec = await call(r.execution.PATCH, "PATCH", `/executions/${executionId}`, { executionId }, { status: "FAILED", actualResult: "500 error" });
    expect(rec.body.data.status).toBe("FAILED");

    const d = await call(r.defects.POST, "POST", "/projects/WEB/defects", { projectKey: "WEB" }, {
      title: "Login returns 500",
      severity: "CRITICAL",
      executionId,
    });
    expect(d.status).toBe(201);
    const key = d.body.data.key as string;
    const list = await call(r.defects.GET, "GET", "/projects/WEB/defects?severity=CRITICAL", { projectKey: "WEB" });
    expect(list.body.data.items.map((x: { key: string }) => x.key)).toContain(key);
    const upd = await call(r.defect.PATCH, "PATCH", `/projects/WEB/defects/${key}`, { projectKey: "WEB", key }, { status: "IN_PROGRESS" });
    expect(upd.body.data.status).toBe("IN_PROGRESS");
    const del = await call(r.defect.DELETE, "DELETE", `/projects/WEB/defects/${key}`, { projectKey: "WEB", key });
    expect([200, 204]).toContain(del.status);
    expect((await call(r.defect.GET, "GET", `/projects/WEB/defects/${key}`, { projectKey: "WEB", key })).status).toBe(404);
  });

  it("returns 422 with field errors for invalid input", async () => {
    signedInAs(ownerA);
    const res = await call(r.projects.POST, "POST", "/projects", {}, { key: "1bad", name: "" });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.error.fieldErrors)).toEqual(expect.arrayContaining(["key", "name"]));
  });

  it("keeps organizations apart, even when IDs are known", async () => {
    signedInAs(ownerB);
    expect((await call(r.project.GET, "GET", "/projects/WEB", { projectKey: "WEB" })).status).toBe(404);
    expect((await call(r.projects.GET, "GET", "/projects")).body.data.items).toHaveLength(0);
    expect((await call(r.run.GET, "GET", `/runs/${runId}`, { runId })).status).toBe(404);
    expect((await call(r.execution.GET, "GET", `/executions/${executionId}`, { executionId })).status).toBe(404);
    expect((await call(r.execution.PATCH, "PATCH", `/executions/${executionId}`, { executionId }, { status: "PASSED" })).status).toBe(404);
    expect((await call(r.run.DELETE, "DELETE", `/runs/${runId}`, { runId })).status).toBe(404);

    // Asking for an organization you do not belong to is refused.
    signedInAs(ownerB, a.slug);
    expect((await call(r.projects.GET, "GET", "/projects")).status).toBe(403);
  });

  it("enforces org and project roles", async () => {
    // A member who is not on the project cannot see it.
    signedInAs(memberA);
    expect((await call(r.project.GET, "GET", "/projects/WEB", { projectKey: "WEB" })).status).toBe(404);
    expect((await call(r.projects.POST, "POST", "/projects", {}, { key: "NOPE", name: "Nope" })).status).toBe(403);

    // A viewer on the project can read but not write.
    signedInAs(ownerA);
    await addToProject(ownerA, "WEB", viewerA, "VIEWER");
    signedInAs(viewerA);
    expect((await call(r.defects.GET, "GET", "/projects/WEB/defects", { projectKey: "WEB" })).status).toBe(200);
    expect((await call(r.defects.POST, "POST", "/projects/WEB/defects", { projectKey: "WEB" }, { title: "Viewer bug" })).status).toBe(403);

    // Billing is owner-only; integrations are admin-only and never accept secrets.
    signedInAs(adminA);
    expect((await call(r.billing.GET, "GET", "/billing")).status).toBe(403);
    const secret = await call(r.integrations.POST, "POST", "/integrations", {}, { provider: "JIRA", name: "Jira", config: { apiToken: "abc" } });
    expect(secret.status).toBe(422);
    const ok = await call(r.integrations.POST, "POST", "/integrations", {}, { provider: "JIRA", name: "Jira", credentialsRef: "vercel-env:JIRA_TOKEN" });
    expect(ok.status).toBe(201);
    expect(ok.body.data).not.toHaveProperty("credentialsRef");
    signedInAs(memberA);
    expect((await call(r.integrations.POST, "POST", "/integrations", {}, { provider: "SLACK", name: "Slack" })).status).toBe(403);
    signedInAs(ownerB);
    const id = ok.body.data.id as string;
    expect((await call(r.integration.DELETE, "DELETE", `/integrations/${id}`, { integrationId: id })).status).toBe(404);
    signedInAs(ownerA);
    expect((await call(r.billing.GET, "GET", "/billing")).status).toBe(200);
  });

  it("serves the signed-in user's own inbox and tasks", async () => {
    signedInAs(ownerA);
    expect((await call(r.me.GET, "GET", "/me")).status).toBe(200);
    expect((await call(r.tasks.GET, "GET", "/tasks")).status).toBe(200);
    expect((await call(r.notifications.GET, "GET", "/notifications?unread=true")).status).toBe(200);
  });

  it("rejects unsigned Clerk webhooks", async () => {
    const res = await r.webhook.POST(new Request("http://localhost/api/webhooks/clerk", { method: "POST", body: "{}" }));
    expect(res.status).toBe(400);
  });
});
