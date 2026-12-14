/**
 * Demo data for local development and previews. Mirrors the frontend sample data
 * (src/mocks/data.ts): the Acme organization, its people, five projects and their
 * requirements, test cases, plans, runs, defects, regression suites, AI history,
 * notifications, activity, integrations, subscription and invoices.
 *
 * Idempotent: users are upserted by email, and the two demo organizations
 * ("acme" and "globex") are deleted and rebuilt on every run. Nothing else is touched.
 *
 *   npm run db:seed        (or: npx prisma db seed)
 *
 * Sign in locally without Clerk by setting AUTH_DEV_USER_EMAIL=maya@acme.dev.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import type {
  AiGenerationKind,
  AiGenerationStatus,
  AutomationStatus,
  DefectStatus,
  ExecutionStatus,
  OrgRole,
  Priority,
  ProjectRole,
  RequirementStatus,
  RequirementType,
  Severity,
  TestCaseType,
} from "../src/generated/prisma/enums";

if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
  console.error("Refusing to seed demo data in production. Set ALLOW_DEMO_SEED=true to override.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// ---------------------------------------------------------------- deterministic helpers
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
const rand = seeded(42);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]!;
const between = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const NOW = Date.now();
const ago = (days: number, hours = 0) => new Date(NOW - days * 86_400_000 - hours * 3_600_000);
const id = () => randomUUID();

// ---------------------------------------------------------------- people
type Person = { key: string; name: string; email: string; title: string; role: string; status: "ACTIVE" | "INVITED" | "DEACTIVATED"; lastSeen: number };
const PEOPLE: Person[] = [
  { key: "u1", name: "Maya Chen", email: "maya@acme.dev", title: "QA Lead, Payments", role: "QA Lead", status: "ACTIVE", lastSeen: 0 },
  { key: "u2", name: "Arjun Patel", email: "arjun@acme.dev", title: "Senior QA Engineer", role: "QA Engineer", status: "ACTIVE", lastSeen: 0 },
  { key: "u3", name: "Sofia Ramirez", email: "sofia@acme.dev", title: "Backend Engineer", role: "Developer", status: "ACTIVE", lastSeen: 0 },
  { key: "u4", name: "Liam O'Connor", email: "liam@acme.dev", title: "Product Manager", role: "Product", status: "ACTIVE", lastSeen: 1 },
  { key: "u5", name: "Aisha Bello", email: "aisha@acme.dev", title: "QA Engineer", role: "QA Engineer", status: "ACTIVE", lastSeen: 0 },
  { key: "u6", name: "Kenji Watanabe", email: "kenji@acme.dev", title: "Mobile Engineer", role: "Developer", status: "ACTIVE", lastSeen: 2 },
  { key: "u7", name: "Elena Novak", email: "elena@acme.dev", title: "Engineering Manager", role: "Admin", status: "ACTIVE", lastSeen: 0 },
  { key: "u8", name: "Daniel Kim", email: "daniel@acme.dev", title: "CTO", role: "Owner", status: "ACTIVE", lastSeen: 3 },
  { key: "u9", name: "Priya Shah", email: "priya@acme.dev", title: "QA Engineer", role: "QA Engineer", status: "INVITED", lastSeen: 5 },
  { key: "u10", name: "Tom Becker", email: "tom@acme.dev", title: "Support Lead", role: "Viewer", status: "DEACTIVATED", lastSeen: 40 },
];
const ORG_ROLE: Record<string, OrgRole> = { Owner: "OWNER", Admin: "ADMIN", Viewer: "VIEWER" };
const PROJECT_ROLE: Record<string, ProjectRole> = {
  "QA Lead": "QA_LEAD",
  "QA Engineer": "QA_ENGINEER",
  Developer: "DEVELOPER",
  Product: "PRODUCT",
  Admin: "QA_LEAD",
  Owner: "QA_LEAD",
  Viewer: "VIEWER",
};

const PROJECTS = [
  { key: "PAY", name: "Payments Platform", description: "Card processing, payouts, refunds and the merchant ledger.", lead: "u1", color: "#8B7CFF", release: "v4.12", members: ["u1", "u2", "u3", "u5", "u7"] },
  { key: "MOB", name: "Mobile Banking App", description: "iOS and Android apps: onboarding, transfers, cards, statements.", lead: "u2", color: "#38BDF8", release: "2.31.0", members: ["u2", "u5", "u6", "u4", "u1"] },
  { key: "ONB", name: "Merchant Onboarding", description: "KYC/KYB flows, document upload, risk scoring and approvals.", lead: "u5", color: "#32C98A", release: "1.8", members: ["u5", "u1", "u4"] },
  { key: "API", name: "Public API v3", description: "REST and webhook surface for partners, with SDKs.", lead: "u3", color: "#F5B94C", release: "3.0-beta.4", members: ["u3", "u2", "u7"] },
  { key: "ADM", name: "Admin Console", description: "Internal operations console: disputes, support tooling, audit.", lead: "u7", color: "#F06475", release: "2026.12", members: ["u7", "u6", "u1"] },
];

const REQS: [string, string, string, number][] = [
  ["PAY", "Refund a captured card payment partially", "Refunds", 100],
  ["PAY", "Payout to verified bank account within T+1", "Payouts", 100],
  ["PAY", "3-D Secure 2 challenge for EU cards", "Authorization", 85],
  ["PAY", "Idempotent charge creation via Idempotency-Key", "Charges", 60],
  ["PAY", "Multi-currency settlement with FX snapshot", "Settlement", 40],
  ["PAY", "Dispute evidence upload and submission", "Disputes", 0],
  ["MOB", "Biometric login with Face ID / fingerprint", "Auth", 100],
  ["MOB", "Instant P2P transfer to phone contact", "Transfers", 75],
  ["MOB", "Freeze and unfreeze a physical card", "Cards", 100],
  ["MOB", "Download monthly statement as PDF", "Statements", 50],
  ["MOB", "Push notification for every card transaction", "Notifications", 100],
  ["MOB", "Offline mode shows cached balance with timestamp", "Accounts", 20],
  ["ONB", "Upload ID document with live capture", "KYC", 100],
  ["ONB", "Business ownership (UBO) declaration form", "KYB", 66],
  ["ONB", "Auto-approve low-risk merchants", "Risk", 100],
  ["ONB", "Resume onboarding from email magic link", "Flow", 0],
  ["API", "Webhook signature verification (HMAC-SHA256)", "Webhooks", 100],
  ["API", "Cursor-based pagination on list endpoints", "Core", 80],
  ["API", "Rate limit headers and 429 retry semantics", "Core", 33],
  ["API", "OAuth client credentials for partners", "Auth", 50],
  ["API", "Versioned error object with doc_url", "Core", 100],
  ["ADM", "Role-based access to dispute queue", "Access", 100],
  ["ADM", "Audit log export as CSV", "Audit", 0],
  ["ADM", "Bulk refund from support console", "Support", 75],
];
const CRITERIA = [
  "Given a valid request, the operation completes and returns a confirmation",
  "Invalid or missing input is rejected with a clear, versioned error",
  "The action is recorded in the audit log with actor and timestamp",
  "Users without permission cannot perform the action",
];

const CASES: [string, string, TestCaseType][] = [
  ["Partial refund less than captured amount succeeds", "Refunds", "FUNCTIONAL"],
  ["Refund exceeding captured amount is rejected", "Refunds", "NEGATIVE"],
  ["Refund of exactly the captured amount closes the charge", "Refunds", "BOUNDARY"],
  ["Payout fails gracefully when bank account is unverified", "Payouts", "NEGATIVE"],
  ["3DS challenge renders inside iframe on Safari", "Authorization", "FUNCTIONAL"],
  ["3DS timeout after 10 minutes declines the payment", "Authorization", "BOUNDARY"],
  ["Duplicate Idempotency-Key returns the original response", "Charges", "FUNCTIONAL"],
  ["Charge endpoint rejects SQL metacharacters in description", "Charges", "SECURITY"],
  ["Settlement report totals match ledger within 0.01", "Settlement", "FUNCTIONAL"],
  ["Biometric login falls back to PIN after 3 failures", "Auth", "FUNCTIONAL"],
  ["P2P transfer to unknown contact sends invite SMS", "Transfers", "FUNCTIONAL"],
  ["Transfer amount field rejects more than 2 decimals", "Transfers", "BOUNDARY"],
  ["Freeze card blocks new authorizations immediately", "Cards", "FUNCTIONAL"],
  ["Statement PDF is screen-reader accessible", "Statements", "ACCESSIBILITY"],
  ["Card transaction push arrives within 5 seconds", "Notifications", "PERFORMANCE"],
  ["Offline banner shows last sync time", "Accounts", "USABILITY"],
  ["Live ID capture rejects blurry images", "KYC", "NEGATIVE"],
  ["UBO form requires at least one owner over 25%", "KYB", "BOUNDARY"],
  ["Low-risk merchant is auto-approved under 2 minutes", "Risk", "PERFORMANCE"],
  ["Magic link expires after 24 hours", "Flow", "SECURITY"],
  ["Webhook with invalid signature returns 401", "Webhooks", "SECURITY"],
  ["List endpoint returns next_cursor until exhausted", "Core", "FUNCTIONAL"],
  ["429 response includes Retry-After header", "Core", "FUNCTIONAL"],
  ["Client credentials token expires after 1 hour", "Auth", "SECURITY"],
  ["Error object includes doc_url and request_id", "Core", "FUNCTIONAL"],
  ["Support agent without role cannot open dispute queue", "Access", "SECURITY"],
  ["Audit log CSV export handles 100k rows", "Audit", "PERFORMANCE"],
  ["Bulk refund shows per-row result summary", "Support", "USABILITY"],
  ["Login form announces errors to screen readers", "Auth", "ACCESSIBILITY"],
  ["Payment form is usable at 200% zoom", "Authorization", "ACCESSIBILITY"],
];
const STEPS = [
  { action: "Open the relevant screen or endpoint in the staging environment", expectedResult: "Screen loads without errors" },
  { action: "Enter the input described in the title", expectedResult: "Field accepts the value and shows inline validation", testData: "amount=49.99, currency=EUR" },
  { action: "Submit the request", expectedResult: "A confirmation appears within 2 seconds" },
  { action: "Check the audit log and resulting record", expectedResult: "Record matches input and audit entry exists" },
];
const FOLDERS = ["Smoke", "Regression", "Release 4.12", "Edge cases", "API contract", "Accessibility"];

const DEFECTS: [string, string][] = [
  ["Partial refund double-counts fees in merchant ledger", "Refunds"],
  ["3DS iframe blank on Safari 19 with ITP enabled", "Authorization"],
  ["Payout webhook fires twice on retry", "Payouts"],
  ["P2P transfer spinner never resolves on slow 3G", "Transfers"],
  ["Face ID prompt shows again after successful login", "Auth"],
  ["Statement PDF misses transactions on last day of month", "Statements"],
  ["Card freeze toggle state lost after app relaunch", "Cards"],
  ["ID capture crashes on Pixel 9 with HDR on", "KYC"],
  ["UBO percentage accepts 101%", "KYB"],
  ["Rate limit header off by one", "Core"],
  ["Webhook signature uses wrong timestamp tolerance", "Webhooks"],
  ["Cursor pagination skips records with equal created_at", "Core"],
  ["Dispute queue visible to read-only agents", "Access"],
  ["CSV export times out above 50k rows", "Audit"],
  ["Bulk refund summary shows wrong currency symbol", "Support"],
  ["Settlement FX rate rounded before multiplication", "Settlement"],
  ["Error doc_url points to v2 docs", "Core"],
  ["Push notification shows raw merchant descriptor", "Notifications"],
  ["Offline banner overlaps navigation bar on iPhone SE", "Accounts"],
  ["Magic link works after being used once", "Flow"],
  ["Idempotency cache evicted after 1 hour instead of 24", "Charges"],
  ["Amount field accepts negative numbers via paste", "Transfers"],
  ["Login error not announced by VoiceOver", "Auth"],
  ["Auto-approval skips sanctions screening on retry", "Risk"],
  ["Refund button enabled for already-refunded charge", "Refunds"],
  ["Payout schedule ignores bank holidays in DE", "Payouts"],
  ["Admin audit log timezone shows UTC without label", "Audit"],
  ["Client credentials token not revoked on key rotation", "Auth"],
];
const DEFECT_STATUSES: DefectStatus[] = ["NEW", "NEW", "TRIAGED", "IN_PROGRESS", "IN_PROGRESS", "IN_REVIEW", "RESOLVED", "CLOSED", "REOPENED"];

const PLANS = [
  { n: 12, project: "PAY", name: "Payments v4.12 release", release: "v4.12", status: "ACTIVE", owner: "u1", start: 6, end: -4, env: ["Staging", "Pre-prod"], mix: [0.69, 0.05, 0.02] },
  { n: 31, project: "MOB", name: "Mobile 2.31 regression", release: "2.31.0", status: "ACTIVE", owner: "u2", start: 3, end: -7, env: ["iOS 19", "Android 16"], mix: [0.42, 0.07, 0.03] },
  { n: 4, project: "API", name: "API v3 beta hardening", release: "3.0-beta.4", status: "ACTIVE", owner: "u3", start: 10, end: -2, env: ["Sandbox"], mix: [0.67, 0.16, 0.02] },
  { n: 8, project: "ONB", name: "Onboarding 1.8 sign-off", release: "1.8", status: "COMPLETED", owner: "u5", start: 21, end: 12, env: ["Staging"], mix: [0.97, 0.01, 0] },
  { n: 5, project: "ADM", name: "Console December release", release: "2026.12", status: "DRAFT", owner: "u7", start: -3, end: -14, env: ["Staging"], mix: [0, 0, 0] },
  { n: 11, project: "PAY", name: "Payments v4.11 release", release: "v4.11", status: "ARCHIVED", owner: "u1", start: 40, end: 30, env: ["Staging", "Pre-prod"], mix: [0.97, 0.01, 0.01] },
] as const;

const SUITES = [
  { name: "Payments smoke", project: "PAY", kind: "STATIC", owner: "u1", trend: [96, 97, 95, 98, 94, 96, 93.8] },
  { name: "Payments full regression", project: "PAY", kind: "RULE_BASED", owner: "u1", trend: [90, 92, 91, 93, 92, 90, 91.2], rule: { regressionOnly: false, priority: ["CRITICAL", "HIGH", "MEDIUM"] } },
  { name: "Mobile critical paths", project: "MOB", kind: "STATIC", owner: "u2", trend: [91, 89, 88, 86, 87, 85, 84.1] },
  { name: "API contract suite", project: "API", kind: "RULE_BASED", owner: "u3", trend: [88, 84, 82, 80, 79, 78, 76.6], rule: { modules: ["Core", "Webhooks", "Auth"] } },
  { name: "AI-selected: ledger change", project: "PAY", kind: "AI_SELECTED", owner: "u1", trend: [94, 96.7] },
  { name: "Onboarding happy paths", project: "ONB", kind: "STATIC", owner: "u5", trend: [98, 100, 100, 97, 100, 100, 100] },
] as const;

// ---------------------------------------------------------------- main
async function main() {
  console.log("Seeding BugSense demo data...");

  // Rebuild the demo organizations from scratch (cascades to all tenant rows).
  await prisma.organization.deleteMany({ where: { slug: { in: ["acme", "globex"] } } });

  // People are global; keep their ids stable across runs.
  const user: Record<string, { id: string; name: string }> = {};
  for (const p of PEOPLE) {
    const u = await prisma.user.upsert({
      where: { email: p.email },
      update: { name: p.name, title: p.title, lastSeenAt: ago(p.lastSeen, 2) },
      create: { email: p.email, name: p.name, title: p.title, lastSeenAt: ago(p.lastSeen, 2) },
    });
    user[p.key] = { id: u.id, name: u.name };
  }
  const uid = (k: string) => user[k]!.id;
  const person = (k: string) => PEOPLE.find((p) => p.key === k)!;

  const org = await prisma.organization.create({
    data: { name: "Acme Financial", slug: "acme", aiMonthlyTokenBudget: 2_000_000, settings: { timezone: "Europe/Berlin" } },
  });
  const organizationId = org.id;

  await prisma.organizationMembership.createMany({
    data: PEOPLE.map((p) => ({
      organizationId,
      userId: uid(p.key),
      role: ORG_ROLE[p.role] ?? "MEMBER",
      status: p.status,
      invitedById: p.status === "INVITED" ? uid("u7") : null,
      createdAt: ago(200 - Number(p.key.slice(1)) * 10),
    })),
  });

  // ---------------- projects
  const project: Record<string, { id: string; key: string }> = {};
  for (const p of PROJECTS) {
    const row = await prisma.project.create({
      data: {
        organizationId,
        key: p.key,
        name: p.name,
        description: p.description,
        color: p.color,
        currentRelease: p.release,
        leadId: uid(p.lead),
        createdById: uid("u8"),
        createdAt: ago(180),
      },
    });
    project[p.key] = { id: row.id, key: p.key };
    await prisma.projectMembership.createMany({
      data: p.members.map((m) => ({
        organizationId,
        projectId: row.id,
        userId: uid(m),
        role: m === p.lead ? "QA_LEAD" : PROJECT_ROLE[person(m).role]!,
      })),
    });
  }
  await prisma.projectStar.createMany({
    data: [
      { organizationId, projectId: project.PAY!.id, userId: uid("u1") },
      { organizationId, projectId: project.MOB!.id, userId: uid("u1") },
    ],
  });

  // ---------------- requirements
  type Req = { id: string; key: string; project: string; module: string; coverage: number };
  const reqs: Req[] = [];
  for (const [i, [pk, title, module, coverage]] of REQS.entries()) {
    const number = 101 + i;
    const reqId = id();
    const status: RequirementStatus = coverage === 0 ? pick(["DRAFT", "IN_REVIEW"] as const) : pick(["APPROVED", "APPROVED", "IMPLEMENTED"] as const);
    const versions = coverage > 0 && i % 3 === 0 ? 2 : 1;
    await prisma.requirement.create({
      data: {
        id: reqId,
        organizationId,
        projectId: project[pk]!.id,
        key: `${pk}-R-${number}`,
        number,
        title,
        type: pick(["STORY", "STORY", "FEATURE", "EPIC", "BUG_FIX"] as RequirementType[]),
        status,
        priority: pick(["CRITICAL", "HIGH", "HIGH", "MEDIUM", "MEDIUM", "LOW"] as Priority[]),
        module,
        ownerId: uid(pick(["u4", "u1", "u7", "u3"])),
        aiQualityScore: between(58, 98),
        currentVersion: versions,
        createdById: uid("u4"),
        createdAt: ago(between(30, 90)),
        updatedAt: ago(between(0, 20), between(0, 20)),
      },
    });
    const criteria = CRITERIA.slice(0, between(2, 4));
    for (let v = 1; v <= versions; v++) {
      await prisma.requirementVersion.create({
        data: {
          organizationId,
          requirementId: reqId,
          version: v,
          title,
          description: `As a ${pk === "ADM" ? "support agent" : pk === "API" ? "partner developer" : "merchant"}, I want to ${title.toLowerCase()} so that the flow is reliable and auditable.`,
          acceptanceCriteria: v === versions ? criteria : criteria.slice(0, 2),
          changeNote: v === 1 ? "Initial version" : "Clarified acceptance criteria after refinement",
          createdById: uid("u4"),
          createdAt: ago(versions - v + 10),
        },
      });
    }
    reqs.push({ id: reqId, key: `${pk}-R-${number}`, project: pk, module, coverage });
  }

  // ---------------- test cases (version, steps, requirement links)
  type Case = { id: string; key: string; project: string; module: string; priority: Priority; versionId: string; stepIds: string[]; title: string; status: string };
  const cases: Case[] = [];
  for (let i = 0; i < 72; i++) {
    const [baseTitle, module, type] = CASES[i % CASES.length]!;
    const req = reqs.find((r) => r.module === module) ?? reqs[i % reqs.length]!;
    const pk = req.project;
    const variant = Math.floor(i / CASES.length);
    const title = variant === 0 ? baseTitle : `${baseTitle} (${["Android", "iOS", "Web"][variant % 3]})`;
    const number = 200 + i;
    const caseId = id();
    const versionId = id();
    const priority = pick(["CRITICAL", "HIGH", "HIGH", "MEDIUM", "MEDIUM", "MEDIUM", "LOW"] as Priority[]);
    const status = pick(["READY", "READY", "READY", "READY", "DRAFT", "DEPRECATED"] as const);
    const steps = STEPS.slice(0, between(3, 4));
    const source = pick(["MANUAL", "AI", "AI", "IMPORT"] as const);
    await prisma.testCase.create({
      data: {
        id: caseId,
        organizationId,
        projectId: project[pk]!.id,
        key: `${pk}-TC-${number}`,
        number,
        title,
        type,
        priority,
        status,
        automation: pick(["MANUAL", "AUTOMATED", "AUTOMATED", "TO_AUTOMATE"] as AutomationStatus[]),
        source,
        module,
        folder: pick(FOLDERS),
        tags: [pick(["smoke", "regression", "p0", "release", "edge"]), pick(["web", "mobile", "api"])],
        ownerId: uid(pick(["u1", "u2", "u5", "u9"])),
        isRegression: rand() < 0.6,
        createdById: uid("u1"),
        createdAt: ago(between(20, 80)),
        updatedAt: ago(between(0, 14)),
        versions: {
          create: {
            id: versionId,
            version: 1,
            title,
            preconditions: "User is signed in as a merchant admin with a verified account and test card 4242 4242 4242 4242.",
            estimatedMinutes: between(2, 15),
            changeNote: "Initial version",
            createdById: uid("u1"),
          },
        },
      },
    });
    const stepIds = steps.map(() => id());
    await prisma.testStep.createMany({
      data: steps.map((s, idx) => ({ id: stepIds[idx], organizationId, testCaseVersionId: versionId, position: idx + 1, ...s })),
    });
    if (req.coverage > 0 && req.module === module) {
      await prisma.requirementTestCase.create({ data: { organizationId, requirementId: req.id, testCaseId: caseId } });
    }
    cases.push({ id: caseId, key: `${pk}-TC-${number}`, project: pk, module, priority, versionId, stepIds, title, status });
  }
  const liveCases = (pk: string) => cases.filter((c) => c.project === pk && c.status !== "DEPRECATED");

  // ---------------- executions helper
  async function createRun(opts: {
    pk: string;
    name: string;
    planId?: string;
    suiteId?: string;
    env: string;
    build?: string;
    daysAgo: number;
    caseList: Case[];
    mix: readonly number[]; // pass, fail, block shares; rest untested
    complete: boolean;
    assignees: string[];
  }) {
    const runId = id();
    const started = ago(opts.daysAgo, 6);
    await prisma.testRun.create({
      data: {
        id: runId,
        organizationId,
        projectId: project[opts.pk]!.id,
        testPlanId: opts.planId,
        regressionSuiteId: opts.suiteId,
        name: opts.name,
        environment: opts.env,
        buildVersion: opts.build,
        status: opts.complete ? "COMPLETED" : "IN_PROGRESS",
        startedAt: started,
        completedAt: opts.complete ? ago(opts.daysAgo, 1) : null,
        createdById: uid(opts.assignees[0]!),
        createdAt: started,
      },
    });
    const [p, f, b] = opts.mix;
    const execs: { id: string; status: ExecutionStatus; c: Case }[] = [];
    const rows = opts.caseList.map((c, i) => {
      const r = (i + 0.5) / opts.caseList.length;
      let status: ExecutionStatus = "UNTESTED";
      if (r < p!) status = "PASSED";
      else if (r < p! + f!) status = "FAILED";
      else if (r < p! + f! + b!) status = "BLOCKED";
      else if (opts.complete) status = "SKIPPED";
      else if (rand() < 0.15) status = "IN_PROGRESS";
      const eid = id();
      execs.push({ id: eid, status, c });
      const done = status !== "UNTESTED" && status !== "IN_PROGRESS";
      const assignee = opts.assignees[i % opts.assignees.length]!;
      return {
        id: eid,
        organizationId,
        testRunId: runId,
        testCaseId: c.id,
        testCaseVersionId: c.versionId,
        assigneeId: uid(assignee),
        status,
        actualResult: status === "FAILED" ? "Result differed from the expected outcome; see linked defect." : null,
        durationSec: done ? between(30, 900) : null,
        executedById: done ? uid(assignee) : null,
        executedAt: done ? new Date(started.getTime() + between(1, 5) * 3_600_000) : null,
      };
    });
    // Shuffle which cases fail so it is not always the same ones.
    rows.sort(() => rand() - 0.5);
    await prisma.testExecution.createMany({ data: rows });
    const stepRows = execs
      .filter((e) => e.status !== "UNTESTED")
      .flatMap((e) =>
        e.c.stepIds.map((stepId, si) => ({
          organizationId,
          testExecutionId: e.id,
          testStepId: stepId,
          status: (e.status === "FAILED" && si === e.c.stepIds.length - 1
            ? "FAILED"
            : e.status === "BLOCKED" && si > 0
              ? "BLOCKED"
              : e.status === "IN_PROGRESS" && si > 0
                ? "UNTESTED"
                : e.status === "SKIPPED"
                  ? "SKIPPED"
                  : "PASSED") as ExecutionStatus,
        })),
      );
    if (stepRows.length) await prisma.testStepExecution.createMany({ data: stepRows });
    return { runId, execs };
  }

  // ---------------- plans + runs
  const planIds: Record<string, string> = {};
  const allExecs: { id: string; status: ExecutionStatus; c: Case }[] = [];
  for (const pl of PLANS) {
    const planId = id();
    planIds[`${pl.project}-TP-${pl.n}`] = planId;
    const scope = liveCases(pl.project);
    const members = PROJECTS.find((p) => p.key === pl.project)!.members.filter((m) => ["QA Lead", "QA Engineer"].includes(person(m).role));
    const assignees = members.length ? members : [pl.owner];
    await prisma.testPlan.create({
      data: {
        id: planId,
        organizationId,
        projectId: project[pl.project]!.id,
        key: `${pl.project}-TP-${pl.n}`,
        number: pl.n,
        name: pl.name,
        description: `Release testing for ${pl.release}.`,
        release: pl.release,
        status: pl.status,
        environments: [...pl.env],
        startDate: ago(pl.start),
        endDate: ago(pl.end),
        ownerId: uid(pl.owner),
        createdById: uid(pl.owner),
        createdAt: ago(pl.start + 2),
      },
    });
    await prisma.testPlanCase.createMany({
      data: scope.map((c, i) => ({ organizationId, testPlanId: planId, testCaseId: c.id, position: i, assigneeId: uid(assignees[i % assignees.length]!) })),
    });
    if (pl.status === "DRAFT") continue;
    for (const [ei, env] of pl.env.entries()) {
      const { execs } = await createRun({
        pk: pl.project,
        name: `${pl.name} · ${env}`,
        planId,
        env,
        build: pl.release,
        daysAgo: Math.max(0, pl.status === "ACTIVE" ? ei : pl.end),
        caseList: scope,
        mix: pl.mix,
        complete: pl.status !== "ACTIVE",
        assignees,
      });
      allExecs.push(...execs);
    }
  }

  // ---------------- regression suites (+ history runs for trends)
  for (const s of SUITES) {
    const suiteId = id();
    const pool = liveCases(s.project);
    const members =
      s.kind === "RULE_BASED" && "rule" in s && s.rule && "modules" in s.rule
        ? pool.filter((c) => (s.rule as unknown as { modules: readonly string[] }).modules.includes(c.module))
        : s.kind === "AI_SELECTED"
          ? pool.filter((c) => ["Refunds", "Settlement", "Charges", "Payouts"].includes(c.module))
          : pool.filter((_, i) => i % 2 === 0 || s.kind === "RULE_BASED");
    await prisma.regressionSuite.create({
      data: {
        id: suiteId,
        organizationId,
        projectId: project[s.project]!.id,
        name: s.name,
        description: s.kind === "AI_SELECTED" ? "Cases ranked by change impact for PR #2291 (ledger fees)." : `${s.name} for ${s.project}.`,
        kind: s.kind,
        rule: "rule" in s ? s.rule : undefined,
        ownerId: uid(s.owner),
        createdById: uid(s.owner),
        createdAt: ago(60),
      },
    });
    await prisma.regressionSuiteCase.createMany({
      data: members.map((c, i) => ({
        organizationId,
        regressionSuiteId: suiteId,
        testCaseId: c.id,
        position: i,
        addedById: uid(s.owner),
        reason: s.kind === "AI_SELECTED" ? `Touches ${c.module.toLowerCase()} code changed in the PR` : null,
        riskScore: s.kind === "AI_SELECTED" ? Math.round((0.95 - i * 0.04) * 100) / 100 : null,
      })),
    });
    for (const [ti, rate] of s.trend.entries()) {
      const daysBack = (s.trend.length - 1 - ti) * 2;
      const { execs } = await createRun({
        pk: s.project,
        name: `${s.name} #${ti + 1}`,
        suiteId,
        env: "Staging",
        daysAgo: daysBack,
        caseList: members,
        mix: [rate / 100, (100 - rate) / 100 * 0.75, (100 - rate) / 100 * 0.25],
        complete: true,
        assignees: [s.owner],
      });
      allExecs.push(...execs);
    }
  }

  // ---------------- defects
  const defectIds: Record<string, string> = {};
  for (const [i, [title, module]] of DEFECTS.entries()) {
    const req = reqs.find((r) => r.module === module) ?? reqs[0]!;
    const pk = req.project;
    const number = 30 + i;
    const key = `${pk}-D-${number}`;
    const age = between(0, 45);
    const status = i === 0 ? "RESOLVED" : pick(DEFECT_STATUSES);
    const linkedCase = cases.find((c) => c.module === module && c.project === pk);
    const failedExec = allExecs.find((e) => e.status === "FAILED" && e.c.id === linkedCase?.id);
    const createdAt = ago(age, between(0, 12));
    const defectId = id();
    defectIds[key] = defectId;
    await prisma.defect.create({
      data: {
        id: defectId,
        organizationId,
        projectId: project[pk]!.id,
        key,
        number,
        title,
        description: `Observed while executing the ${module.toLowerCase()} regression run. The behaviour differs from the acceptance criteria and reproduces consistently on the listed environment.`,
        stepsToReproduce: ["Sign in as a merchant admin on staging", `Open ${module} and repeat the action from the linked test case`, "Observe the result in the UI and in the API response"],
        expectedResult: "The operation completes once and the resulting record matches the input.",
        actualResult: "The result is inconsistent with the input (see attachment and request ID in the log).",
        severity: pick(["CRITICAL", "MAJOR", "MAJOR", "MINOR", "MINOR", "TRIVIAL"] as Severity[]),
        priority: pick(["CRITICAL", "HIGH", "HIGH", "MEDIUM", "LOW"] as Priority[]),
        status,
        module,
        environment: pick(["Staging", "Staging", "Production", "QA", "Pre-prod"]),
        foundInBuild: PROJECTS.find((p) => p.key === pk)!.release,
        fixedInBuild: ["RESOLVED", "CLOSED"].includes(status) ? `${PROJECTS.find((p) => p.key === pk)!.release}-hotfix.1` : null,
        labels: [pick(["regression", "customer-reported", "release-blocker", "ux"]), module.toLowerCase()],
        assigneeId: status === "NEW" ? null : uid(pick(["u3", "u6", "u3", "u7"])),
        reporterId: uid(pick(["u1", "u2", "u5"])),
        testCaseId: linkedCase?.id,
        testExecutionId: failedExec?.id,
        requirementId: req.id,
        aiDrafted: i === 3,
        resolvedAt: ["RESOLVED", "CLOSED", "READY_FOR_RETEST", "VERIFIED"].includes(status) ? ago(Math.max(0, age - between(1, Math.max(1, age)))) : null,
        closedAt: status === "CLOSED" ? ago(Math.max(0, age - between(1, Math.max(1, age)))) : null,
        createdAt,
        updatedAt: ago(Math.max(0, age - between(0, age))),
      },
    });
  }
  // A duplicate pair and a conversation on PAY-D-30, like the mocks.
  await prisma.defect.update({ where: { id: defectIds["MOB-D-33"]! }, data: { duplicateOfId: defectIds["MOB-D-34"], status: "DUPLICATE", closedAt: ago(0, 8) } }).catch(() => undefined);
  const d30 = defectIds["PAY-D-30"]!;
  await prisma.defectComment.createMany({
    data: [
      { organizationId, defectId: d30, authorId: uid("u1"), body: "Reproduced on staging with a €49.99 partial refund. Fee line appears twice in the ledger export.", createdAt: ago(3) },
      { organizationId, defectId: d30, authorId: uid("u3"), body: "Root cause: fee reversal ran in both the refund handler and the ledger consumer. Fix in PR #2291.", createdAt: ago(1) },
      { organizationId, defectId: d30, authorId: uid("u3"), body: "@Maya Chen can you confirm the ledger totals after the fix?", mentions: [uid("u1")], createdAt: ago(0, 0.2) },
    ],
  });
  await prisma.defectAttachment.create({
    data: {
      organizationId,
      defectId: d30,
      fileName: "ledger-export.csv",
      mimeType: "text/csv",
      sizeBytes: 48_213,
      storageKey: `org/${organizationId}/defects/${d30}/${id()}-ledger-export.csv`,
      uploadedById: uid("u1"),
    },
  });

  // ---------------- AI: conversations, generations, usage
  const conv = await prisma.aIConversation.create({
    data: {
      organizationId,
      projectId: project.PAY!.id,
      userId: uid("u1"),
      title: "3DS test coverage for EU issuers",
      createdAt: ago(0, 2),
      messages: {
        create: [
          { role: "USER", content: "Which 3DS scenarios are we missing for EU cards?", createdAt: ago(0, 2) },
          {
            role: "ASSISTANT",
            content: "Coverage for PAY-R-103 is 85%. Missing: frictionless flow with exemption, challenge timeout on mobile web, and issuer fallback to 3DS1. I can draft test cases for these.",
            model: "claude-opus-5-5",
            inputTokens: 3200,
            outputTokens: 410,
            createdAt: ago(0, 1.9),
          },
        ],
      },
    },
  });
  await prisma.aIConversation.create({
    data: {
      organizationId,
      projectId: project.MOB!.id,
      userId: uid("u2"),
      title: "Flaky biometric login cases",
      createdAt: ago(2),
      messages: { create: [{ role: "USER", content: "Why does MOB critical paths keep flaking on Face ID?", createdAt: ago(2) }] },
    },
  });

  const draft = (title: string, i: number) => ({
    title: `${title} — scenario ${i + 1}`,
    preconditions: "Test merchant with EU card issuer configured.",
    type: pick(["FUNCTIONAL", "NEGATIVE", "BOUNDARY", "SECURITY"] as TestCaseType[]),
    priority: pick(["HIGH", "MEDIUM", "MEDIUM", "LOW"] as Priority[]),
    automation: "MANUAL" as AutomationStatus,
    steps: STEPS.slice(0, 3),
    tags: ["ai"],
    rationale: "Covers an acceptance criterion with no linked case.",
  });
  const GENS: { kind: AiGenerationKind; title: string; req?: string; project: string; by: string; days: number; status: AiGenerationStatus; produced: number; accepted: number; tokens: number; pinned?: boolean; saved?: string[]; conv?: boolean; error?: string }[] = [
    { kind: "TEST_CASES", title: "3-D Secure 2 challenge for EU cards", req: "PAY-R-103", project: "PAY", by: "u1", days: 0.03, status: "PARTIALLY_ACCEPTED", produced: 18, accepted: 14, tokens: 48210, conv: true },
    { kind: "EDGE_CASES", title: "Transfer amount boundaries", req: "MOB-R-108", project: "MOB", by: "u2", days: 0.12, status: "COMPLETED", produced: 11, accepted: 11, tokens: 21980, saved: ["3ds", "release-4.12"], pinned: true },
    { kind: "DEFECT_DRAFT", title: "Defect draft from failed run", project: "MOB", by: "u2", days: 0.17, status: "COMPLETED", produced: 1, accepted: 1, tokens: 6120 },
    { kind: "REGRESSION_SELECTION", title: "Regression scope for PR #2291 (ledger fees)", project: "PAY", by: "u1", days: 1, status: "COMPLETED", produced: 38, accepted: 31, tokens: 52400, saved: ["ledger"], pinned: true },
    { kind: "REQUIREMENT_REVIEW", title: "Quality check: OAuth client credentials", req: "API-R-120", project: "API", by: "u3", days: 1.2, status: "COMPLETED", produced: 6, accepted: 4, tokens: 9050 },
    { kind: "TEST_CASES", title: "Webhook signature verification", req: "API-R-117", project: "API", by: "u2", days: 2, status: "FAILED", produced: 0, accepted: 0, tokens: 1200, error: "The model response was cut off before the drafts were complete. Try again with fewer cases." },
    { kind: "RISK_ANALYSIS", title: "Release risk: Mobile 2.31", project: "MOB", by: "u7", days: 2.25, status: "COMPLETED", produced: 9, accepted: 9, tokens: 33100, saved: ["release", "risk"] },
    { kind: "TEST_CASES", title: "UBO declaration form", req: "ONB-R-114", project: "ONB", by: "u5", days: 3, status: "PARTIALLY_ACCEPTED", produced: 15, accepted: 12, tokens: 39870 },
    { kind: "EDGE_CASES", title: "Cursor pagination edge cases", req: "API-R-118", project: "API", by: "u3", days: 4, status: "RUNNING", produced: 0, accepted: 0, tokens: 0 },
  ];
  for (const g of GENS) {
    const genId = id();
    const req = g.req ? reqs.find((r) => r.key === g.req) : undefined;
    const isDraft = g.kind === "TEST_CASES" || g.kind === "EDGE_CASES";
    const projectCases = cases.filter((c) => c.project === g.project);
    let output: object | undefined;
    if (isDraft && g.produced) {
      output = {
        items: Array.from({ length: g.produced }, (_, i) => ({
          ...draft(g.title, i),
          ...(i < g.accepted ? { acceptedKey: projectCases[i % projectCases.length]?.key } : {}),
        })),
      };
    } else if (g.kind === "REGRESSION_SELECTION") {
      output = { cases: projectCases.slice(0, 10).map((c, i) => ({ key: c.key, riskScore: 0.95 - i * 0.05, reason: `Touches ${c.module}` })), estimatedDuration: "2h 40m" };
    } else if (g.kind === "REQUIREMENT_REVIEW") {
      output = { score: 72, issues: ["Token lifetime is not specified", "No criterion for revoked client secrets", "Error format for invalid_scope is undefined"] };
    } else if (g.kind === "RISK_ANALYSIS") {
      output = { risks: [{ area: "Transfers on slow networks", level: "high" }, { area: "Face ID re-prompt", level: "medium" }, { area: "Statement PDF month boundary", level: "medium" }] };
    } else if (g.kind === "DEFECT_DRAFT") {
      output = { title: "P2P transfer spinner never resolves on slow 3G", severity: "MAJOR", steps: ["Throttle network to 3G", "Send a P2P transfer", "Observe spinner"] };
    }
    const created = ago(g.days);
    const done = g.status !== "RUNNING" && g.status !== "PENDING";
    await prisma.aIGeneration.create({
      data: {
        id: genId,
        organizationId,
        projectId: project[g.project]!.id,
        conversationId: g.conv ? conv.id : null,
        requirementId: req?.id,
        kind: g.kind,
        status: g.status,
        title: g.title,
        input: { instructions: null, count: g.produced || null },
        output: output ?? undefined,
        itemsProduced: g.produced,
        itemsAccepted: g.accepted,
        model: "claude-opus-5-5",
        promptVersion: `${g.kind.toLowerCase()}@3`,
        confidence: done && g.status !== "FAILED" ? Math.round((0.7 + rand() * 0.25) * 100) / 100 : null,
        error: g.error,
        pinned: g.pinned ?? false,
        savedAt: g.saved ? created : null,
        tags: g.saved ?? [],
        requestedById: uid(g.by),
        startedAt: created,
        completedAt: done ? new Date(created.getTime() + 30_000) : null,
        createdAt: created,
      },
    });
    if (g.tokens) {
      const input = Math.round(g.tokens * 0.8);
      const out = g.tokens - input;
      await prisma.aIUsage.create({
        data: {
          organizationId,
          generationId: genId,
          userId: uid(g.by),
          feature: g.kind.toLowerCase(),
          model: "claude-opus-5-5",
          inputTokens: input,
          outputTokens: out,
          cacheReadTokens: Math.round(input * 0.4),
          // $4 / MTok input, $20 / MTok output.
          costMicroUsd: BigInt(input * 4 + out * 20),
          latencyMs: between(8_000, 40_000),
          stopReason: g.status === "FAILED" ? "max_tokens" : "end_turn",
          createdAt: created,
        },
      });
    }
  }
  // Background chat usage across the month so the usage chart has a shape.
  await prisma.aIUsage.createMany({
    data: Array.from({ length: 40 }, (_, i) => {
      const input = between(1500, 9000);
      const out = between(200, 1500);
      return {
        organizationId,
        userId: uid(pick(["u1", "u2", "u3", "u5", "u7"])),
        feature: "chat",
        model: "claude-opus-5-5",
        inputTokens: input,
        outputTokens: out,
        costMicroUsd: BigInt(input * 4 + out * 20),
        latencyMs: between(1500, 9000),
        stopReason: "end_turn",
        createdAt: ago(i % 13, between(0, 20)),
      };
    }),
  });

  // ---------------- notifications (Maya's inbox, as in the mocks) + a few for others
  const N = (userKey: string, type: "MENTION" | "ASSIGNMENT" | "DEFECT" | "AI" | "RUN" | "SYSTEM", title: string, body: string, hoursAgo: number, read: boolean, actor?: string, href?: string) => ({
    organizationId,
    userId: uid(userKey),
    type,
    title,
    body,
    href,
    actorId: actor ? uid(actor) : null,
    readAt: read ? ago(0, hoursAgo / 2) : null,
    createdAt: ago(0, hoursAgo),
  });
  await prisma.notification.createMany({
    data: [
      N("u1", "MENTION", "Sofia mentioned you", "“@maya can you confirm the ledger totals after the fix in PAY-D-30?”", 0.2, false, "u3", "/projects/PAY/defects/PAY-D-30"),
      N("u1", "AI", "AI generated 18 test cases", "From PAY-R-103 “3-D Secure 2 challenge for EU cards”. 4 still need review.", 0.6, false, undefined, "/ai/history"),
      N("u1", "RUN", "Regression run finished with 3 failures", "Payments smoke on Staging: 61 passed, 3 failed, 1 blocked.", 1.5, false, undefined, "/test-execution"),
      N("u1", "ASSIGNMENT", "Arjun assigned you 12 test runs", "Mobile 2.31 regression, cycle 2 (iOS 19).", 3, false, "u2", "/tasks"),
      N("u1", "DEFECT", "Critical defect reported", "API-D-41 “Cursor pagination skips records with equal created_at”.", 5, true, "u5", "/defects"),
      N("u1", "AI", "Possible duplicate detected", "MOB-D-33 looks 92% similar to MOB-D-34. Review before triage.", 8, true, undefined, "/defects"),
      N("u1", "SYSTEM", "Jira sync completed", "128 issues synced to project PAY. 2 conflicts need attention.", 26, true, undefined, "/integrations"),
      N("u1", "MENTION", "Liam mentioned you", "“Coverage for ONB-R-115 looks good. Can we sign off today?”", 30, true, "u4", "/requirements"),
      N("u1", "RUN", "Test plan completed", "Onboarding 1.8 sign-off: 97% pass rate.", 48, true, undefined, "/test-plans"),
      N("u1", "SYSTEM", "Your AI credits are 72% used", "Resets on the 1st. Upgrade for higher limits.", 72, true, undefined, "/settings/subscription"),
      N("u3", "ASSIGNMENT", "Maya assigned you PAY-D-30", "Partial refund double-counts fees in merchant ledger.", 50, true, "u1", "/projects/PAY/defects/PAY-D-30"),
      N("u2", "DEFECT", "MOB-D-33 marked duplicate", "Duplicate of MOB-D-34.", 8, false, "u7", "/defects"),
    ],
  });

  // ---------------- activity
  const A = (actor: string, action: string, entityType: string, entityKey: string, summary: string, hoursAgo: number, pk?: string) => ({
    organizationId,
    actorId: uid(actor),
    action,
    entityType,
    entityKey,
    summary,
    projectId: pk ? project[pk]!.id : null,
    createdAt: ago(0, hoursAgo),
  });
  await prisma.activityLog.createMany({
    data: [
      A("u3", "defect.status_changed", "Defect", "PAY-D-30", "Resolved: Partial refund double-counts fees", 0.3, "PAY"),
      A("u1", "ai.drafts_reviewed", "AIGeneration", "PAY-R-103", "Accepted 14 AI test cases for 3-D Secure 2 challenge", 0.7, "PAY"),
      A("u2", "execution.recorded", "TestExecution", "MOB-TC-211", "Failed: Transfer amount field rejects more than 2 decimals", 1.2, "MOB"),
      A("u5", "defect.created", "Defect", "API-D-41", "Reported: Cursor pagination skips records", 2.5, "API"),
      A("u4", "requirement.updated", "Requirement", "ONB-R-114", "Approved requirement: Auto-approve low-risk merchants", 4, "ONB"),
      A("u1", "test_run.created", "TestRun", "PAY-TP-12", "Started test plan: Payments v4.12 release", 6, "PAY"),
      A("u2", "test_case.updated", "TestCase", "MOB-TC-209", "Updated steps in Biometric login falls back to PIN", 24, "MOB"),
      A("u7", "defect.status_changed", "Defect", "ADM-D-42", "Closed: Dispute queue visible to read-only agents", 28, "ADM"),
      A("u7", "member.invited", "OrganizationMembership", "priya@acme.dev", "Invited Priya Shah as Member", 120),
      A("u8", "organization.updated", "Organization", "acme", "Updated organization settings", 240),
    ],
  });

  // ---------------- integrations (secrets live in the secret manager; only refs here)
  await prisma.integration.createMany({
    data: [
      { organizationId, provider: "JIRA", name: "Jira Cloud", status: "CONNECTED", config: { site: "acme.atlassian.net", projectMap: { PAY: "PAYM", MOB: "MOBI" } }, credentialsRef: "vercel-env:JIRA_TOKEN_ACME", lastSyncAt: ago(0, 0.5), createdById: uid("u7") },
      { organizationId, provider: "GITHUB", name: "acme-org", status: "CONNECTED", config: { installationId: 4815162342, repos: ["acme/payments", "acme/mobile"] }, credentialsRef: "vercel-env:GITHUB_APP_KEY", lastSyncAt: ago(0, 1), createdById: uid("u7") },
      { organizationId, provider: "SLACK", name: "#qa-alerts", status: "CONNECTED", config: { channel: "#qa-alerts", digest: "daily" }, credentialsRef: "vercel-env:SLACK_BOT_TOKEN", lastSyncAt: ago(0, 2), createdById: uid("u7") },
      { organizationId, provider: "GITHUB_ACTIONS", name: "payments CI", status: "CONNECTED", config: { workflow: "e2e.yml", format: "junit" }, credentialsRef: "vercel-env:GITHUB_APP_KEY", lastSyncAt: ago(0, 3), createdById: uid("u7") },
      { organizationId, provider: "GITLAB", name: "GitLab", status: "DISCONNECTED", createdById: uid("u7") },
      { organizationId, provider: "MICROSOFT_TEAMS", name: "Microsoft Teams", status: "DISCONNECTED", createdById: uid("u7") },
      { organizationId, provider: "JENKINS", name: "Jenkins", status: "ERROR", config: { url: "https://ci.acme.dev" }, credentialsRef: "vercel-env:JENKINS_TOKEN", lastError: "401 Unauthorized: token expired", lastSyncAt: ago(6), createdById: uid("u7") },
    ],
  });

  // ---------------- subscription + invoices
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const sub = await prisma.subscription.create({
    data: {
      organizationId,
      plan: "BUSINESS",
      status: "ACTIVE",
      seats: 26,
      aiCreditsMonthly: 2_000_000,
      currentPeriodStart: monthStart,
      currentPeriodEnd: new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1)),
    },
  });
  const INV: [string, number, number, "PAID" | "VOID"][] = [
    ["INV-2026-012", 13, 153400, "PAID"],
    ["INV-2026-011", 44, 141600, "PAID"],
    ["INV-2026-010", 74, 141600, "PAID"],
    ["INV-2026-009", 105, 129800, "PAID"],
    ["INV-2026-008", 135, 129800, "VOID"],
  ];
  await prisma.invoice.createMany({
    data: INV.map(([number, days, cents, status]) => ({
      organizationId,
      subscriptionId: sub.id,
      number,
      status,
      subtotalCents: cents,
      taxCents: 0,
      totalCents: cents,
      periodStart: ago(days + 30),
      periodEnd: ago(days),
      issuedAt: ago(days),
      paidAt: status === "PAID" ? ago(days - 1) : null,
    })),
  });

  // ---------------- key counters continue after the seeded numbers
  for (const pk of Object.keys(project)) {
    const maxOf = (rows: { key: string }[]) => Math.max(0, ...rows.filter((r) => r.key.startsWith(`${pk}-`)).map((r) => Number(r.key.split("-").pop())));
    const counters = [
      { entity: "REQUIREMENT" as const, next: maxOf(reqs) + 1 },
      { entity: "TEST_CASE" as const, next: maxOf(cases) + 1 },
      { entity: "TEST_PLAN" as const, next: maxOf(Object.keys(planIds).map((key) => ({ key }))) + 1 },
      { entity: "DEFECT" as const, next: maxOf(Object.keys(defectIds).map((key) => ({ key }))) + 1 },
    ];
    await prisma.projectCounter.createMany({
      data: counters.map((c) => ({ organizationId, projectId: project[pk]!.id, entity: c.entity, next: c.next })),
    });
  }

  // ---------------- a second tenant, to show (and test) isolation
  const hank = await prisma.user.upsert({
    where: { email: "hank@globex.test" },
    update: {},
    create: { email: "hank@globex.test", name: "Hank Scorpio", title: "CEO" },
  });
  const globex = await prisma.organization.create({
    data: {
      name: "Globex Corporation",
      slug: "globex",
      memberships: { create: { userId: hank.id, role: "OWNER" } },
      subscription: { create: { plan: "TEAM", seats: 5, aiCreditsMonthly: 300_000 } },
    },
  });
  const web = await prisma.project.create({
    data: { organizationId: globex.id, key: "WEB", name: "Globex Website", leadId: hank.id, createdById: hank.id },
  });
  await prisma.projectMembership.create({ data: { organizationId: globex.id, projectId: web.id, userId: hank.id, role: "QA_LEAD" } });
  await prisma.defect.create({
    data: { organizationId: globex.id, projectId: web.id, key: "WEB-D-1", number: 1, title: "Globex secret defect", reporterId: hank.id },
  });
  await prisma.projectCounter.create({ data: { organizationId: globex.id, projectId: web.id, entity: "DEFECT", next: 2 } });

  const counts = await Promise.all([
    prisma.requirement.count({ where: { organizationId } }),
    prisma.testCase.count({ where: { organizationId } }),
    prisma.testRun.count({ where: { organizationId } }),
    prisma.testExecution.count({ where: { organizationId } }),
    prisma.defect.count({ where: { organizationId } }),
    prisma.aIGeneration.count({ where: { organizationId } }),
  ]);
  console.log(
    `Done. Acme: ${counts[0]} requirements, ${counts[1]} test cases, ${counts[2]} runs, ${counts[3]} executions, ${counts[4]} defects, ${counts[5]} AI generations. Plus Globex (isolation demo).`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
