/**
 * TEMPORARY FRONTEND SAMPLE DATA.
 *
 * This file exists only so screens can be designed and reviewed before the
 * backend exists. Nothing here is persisted, nothing is fetched, and none of it
 * should be imported by server code, services or tests. When the modules in
 * src/modules/* ship real queries, pages swap these imports for those loaders
 * and this folder is deleted.
 */

// ---------------------------------------------------------------- helpers
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}
const rand = seeded(42)
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)]
const between = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min
const NOW = new Date("2026-12-14T09:00:00Z").getTime()
const daysAgo = (d: number, h = 0) => new Date(NOW - d * 86400000 - h * 3600000).toISOString()

// ---------------------------------------------------------------- types
export type Priority = "critical" | "high" | "medium" | "low"
export type Severity = "critical" | "major" | "minor" | "trivial"
export type RunStatus = "passed" | "failed" | "blocked" | "skipped" | "untested" | "in_progress"
export type DefectStatus = "new" | "triaged" | "in_progress" | "in_review" | "resolved" | "closed" | "reopened"
export type CaseType = "functional" | "negative" | "boundary" | "security" | "performance" | "accessibility" | "usability"
export type Automation = "manual" | "automated" | "to_automate"
export type Role = "Owner" | "Admin" | "QA Lead" | "QA Engineer" | "Developer" | "Product" | "Viewer"

export type User = { id: string; name: string; email: string; initials: string; role: Role; color: string; title: string; status: "active" | "invited" | "deactivated"; lastActive: string }
export type Project = { key: string; name: string; description: string; lead: string; color: string; passRate: number; coverage: number; openDefects: number; cases: number; requirements: number; members: string[]; health: "healthy" | "at_risk" | "critical"; release: string; updatedAt: string; starred: boolean }
export type Requirement = { key: string; project: string; title: string; type: "story" | "epic" | "feature" | "bug_fix"; priority: Priority; status: "draft" | "in_review" | "approved" | "implemented"; coverage: number; linkedCases: number; owner: string; module: string; updatedAt: string; aiQuality: number; criteria: string[] }
export type TestStep = { action: string; expected: string; data?: string }
export type TestCase = { key: string; project: string; title: string; type: CaseType; priority: Priority; automation: Automation; status: "draft" | "ready" | "deprecated"; module: string; folder: string; owner: string; lastRun: RunStatus; lastRunAt: string; requirement: string; source: "manual" | "ai" | "import"; tags: string[]; steps: TestStep[]; preconditions: string; flaky: boolean; version: number; avgDuration: number }
export type Defect = { key: string; project: string; title: string; severity: Severity; priority: Priority; status: DefectStatus; assignee: string; reporter: string; module: string; environment: string; createdAt: string; updatedAt: string; linkedCase?: string; ageDays: number; aiDuplicateOf?: string; description: string; steps: string[]; expected: string; actual: string; labels: string[] }
export type TestPlan = { key: string; project: string; name: string; release: string; status: "draft" | "active" | "completed" | "archived"; owner: string; start: string; end: string; total: number; passed: number; failed: number; blocked: number; untested: number; environments: string[] }
export type Execution = { id: string; plan: string; caseKey: string; title: string; assignee: string; status: RunStatus; environment: string; duration: number; executedAt: string; defects: number; priority: Priority }
export type Notification = { id: string; type: "mention" | "assignment" | "defect" | "ai" | "run" | "system"; title: string; body: string; at: string; read: boolean; actor?: string; href: string }
export type Activity = { id: string; actor: string; verb: string; target: string; targetHref: string; at: string; kind: "case" | "defect" | "run" | "ai" | "requirement" | "plan" }
export type Task = { id: string; title: string; kind: "run" | "review" | "defect" | "requirement" | "ai_review"; ref: string; href: string; project: string; due: string; priority: Priority; status: "todo" | "in_progress" | "done"; estimate: string }
export type AiGeneration = { id: string; kind: "test_cases" | "edge_cases" | "defect_draft" | "regression_selection" | "requirement_review" | "risk_analysis"; title: string; source: string; project: string; by: string; at: string; status: "completed" | "running" | "failed" | "partially_accepted"; produced: number; accepted: number; tokens: number; durationSec: number; model: string; confidence: number }
export type SavedResult = { id: string; title: string; kind: AiGeneration["kind"]; project: string; savedBy: string; at: string; items: number; tags: string[]; summary: string; pinned: boolean }
export type RegressionSuite = { id: string; name: string; project: string; kind: "static" | "rule_based" | "ai_selected"; cases: number; lastRun: string; passRate: number; avgDuration: string; owner: string; trend: number[]; status: "healthy" | "flaky" | "failing" }
export type Integration = { id: string; name: string; category: "Issue tracking" | "Source control" | "CI/CD" | "Communication" | "Automation" | "Identity"; description: string; connected: boolean; color: string; letter: string; lastSync?: string; popular?: boolean }

// ---------------------------------------------------------------- users
export const users: User[] = [
  { id: "u1", name: "Maya Chen", email: "maya@acme.dev", initials: "MC", role: "QA Lead", color: "#8B7CFF", title: "QA Lead, Payments", status: "active", lastActive: daysAgo(0, 1) },
  { id: "u2", name: "Arjun Patel", email: "arjun@acme.dev", initials: "AP", role: "QA Engineer", color: "#38BDF8", title: "Senior QA Engineer", status: "active", lastActive: daysAgo(0, 2) },
  { id: "u3", name: "Sofia Ramirez", email: "sofia@acme.dev", initials: "SR", role: "Developer", color: "#32C98A", title: "Backend Engineer", status: "active", lastActive: daysAgo(0, 4) },
  { id: "u4", name: "Liam O'Connor", email: "liam@acme.dev", initials: "LO", role: "Product", title: "Product Manager", color: "#F5B94C", status: "active", lastActive: daysAgo(1) },
  { id: "u5", name: "Aisha Bello", email: "aisha@acme.dev", initials: "AB", role: "QA Engineer", color: "#F06475", title: "QA Engineer", status: "active", lastActive: daysAgo(0, 6) },
  { id: "u6", name: "Kenji Watanabe", email: "kenji@acme.dev", initials: "KW", role: "Developer", color: "#A78BFA", title: "Mobile Engineer", status: "active", lastActive: daysAgo(2) },
  { id: "u7", name: "Elena Novak", email: "elena@acme.dev", initials: "EN", role: "Admin", color: "#22D3EE", title: "Engineering Manager", status: "active", lastActive: daysAgo(0, 3) },
  { id: "u8", name: "Daniel Kim", email: "daniel@acme.dev", initials: "DK", role: "Owner", color: "#FB923C", title: "CTO", status: "active", lastActive: daysAgo(3) },
  { id: "u9", name: "Priya Shah", email: "priya@acme.dev", initials: "PS", role: "QA Engineer", color: "#4ADE80", title: "QA Engineer", status: "invited", lastActive: daysAgo(5) },
  { id: "u10", name: "Tom Becker", email: "tom@acme.dev", initials: "TB", role: "Viewer", color: "#94A3B8", title: "Support Lead", status: "deactivated", lastActive: daysAgo(40) },
]
export const currentUser = users[0]
export const userById = (id: string) => users.find((u) => u.id === id) ?? users[0]

// ---------------------------------------------------------------- projects
export const projects: Project[] = [
  { key: "PAY", name: "Payments Platform", description: "Card processing, payouts, refunds and the merchant ledger.", lead: "u1", color: "#8B7CFF", passRate: 94.2, coverage: 87, openDefects: 23, cases: 412, requirements: 96, members: ["u1", "u2", "u3", "u5", "u7"], health: "healthy", release: "v4.12", updatedAt: daysAgo(0, 2), starred: true },
  { key: "MOB", name: "Mobile Banking App", description: "iOS and Android apps: onboarding, transfers, cards, statements.", lead: "u2", color: "#38BDF8", passRate: 88.6, coverage: 74, openDefects: 41, cases: 538, requirements: 128, members: ["u2", "u5", "u6", "u4"], health: "at_risk", release: "2.31.0", updatedAt: daysAgo(0, 5), starred: true },
  { key: "ONB", name: "Merchant Onboarding", description: "KYC/KYB flows, document upload, risk scoring and approvals.", lead: "u5", color: "#32C98A", passRate: 97.1, coverage: 92, openDefects: 6, cases: 203, requirements: 54, members: ["u5", "u1", "u4"], health: "healthy", release: "1.8", updatedAt: daysAgo(1), starred: false },
  { key: "API", name: "Public API v3", description: "REST and webhook surface for partners, with SDKs.", lead: "u3", color: "#F5B94C", passRate: 79.4, coverage: 61, openDefects: 37, cases: 296, requirements: 83, members: ["u3", "u2", "u7"], health: "critical", release: "3.0-beta.4", updatedAt: daysAgo(0, 8), starred: false },
  { key: "ADM", name: "Admin Console", description: "Internal operations console: disputes, support tooling, audit.", lead: "u7", color: "#F06475", passRate: 91.8, coverage: 69, openDefects: 12, cases: 174, requirements: 47, members: ["u7", "u6", "u1"], health: "healthy", release: "2026.12", updatedAt: daysAgo(2), starred: false },
]
export const projectByKey = (k: string) => projects.find((p) => p.key === k)

// ---------------------------------------------------------------- requirements
const reqTitles: [string, string, string][] = [
  ["PAY", "Refund a captured card payment partially", "Refunds"],
  ["PAY", "Payout to verified bank account within T+1", "Payouts"],
  ["PAY", "3-D Secure 2 challenge for EU cards", "Authorization"],
  ["PAY", "Idempotent charge creation via Idempotency-Key", "Charges"],
  ["PAY", "Multi-currency settlement with FX snapshot", "Settlement"],
  ["PAY", "Dispute evidence upload and submission", "Disputes"],
  ["MOB", "Biometric login with Face ID / fingerprint", "Auth"],
  ["MOB", "Instant P2P transfer to phone contact", "Transfers"],
  ["MOB", "Freeze and unfreeze a physical card", "Cards"],
  ["MOB", "Download monthly statement as PDF", "Statements"],
  ["MOB", "Push notification for every card transaction", "Notifications"],
  ["MOB", "Offline mode shows cached balance with timestamp", "Accounts"],
  ["ONB", "Upload ID document with live capture", "KYC"],
  ["ONB", "Business ownership (UBO) declaration form", "KYB"],
  ["ONB", "Auto-approve low-risk merchants", "Risk"],
  ["ONB", "Resume onboarding from email magic link", "Flow"],
  ["API", "Webhook signature verification (HMAC-SHA256)", "Webhooks"],
  ["API", "Cursor-based pagination on list endpoints", "Core"],
  ["API", "Rate limit headers and 429 retry semantics", "Core"],
  ["API", "OAuth client credentials for partners", "Auth"],
  ["API", "Versioned error object with doc_url", "Core"],
  ["ADM", "Role-based access to dispute queue", "Access"],
  ["ADM", "Audit log export as CSV", "Audit"],
  ["ADM", "Bulk refund from support console", "Support"],
]
export const requirements: Requirement[] = reqTitles.map(([proj, title, module], i) => {
  const coverage = [100, 100, 85, 60, 40, 0, 100, 75, 100, 50, 100, 20, 100, 66, 100, 0, 100, 80, 33, 50, 100, 100, 0, 75][i]
  return {
    key: `${proj}-R-${101 + i}`,
    project: proj,
    title,
    type: pick(["story", "story", "feature", "epic", "bug_fix"] as const),
    priority: pick(["critical", "high", "high", "medium", "medium", "low"] as const),
    status: coverage === 0 ? pick(["draft", "in_review"] as const) : pick(["approved", "approved", "implemented"] as const),
    coverage,
    linkedCases: coverage === 0 ? 0 : between(2, 14),
    owner: pick(["u4", "u1", "u7", "u3"]),
    module,
    updatedAt: daysAgo(between(0, 20), between(0, 20)),
    aiQuality: between(58, 98),
    criteria: [
      "Given a valid request, the operation completes and returns a confirmation",
      "Invalid or missing input is rejected with a clear, versioned error",
      "The action is recorded in the audit log with actor and timestamp",
      "Users without permission cannot perform the action",
    ].slice(0, between(2, 4)),
  }
})

// ---------------------------------------------------------------- test cases
const caseTemplates: [string, string, CaseType][] = [
  ["Partial refund less than captured amount succeeds", "Refunds", "functional"],
  ["Refund exceeding captured amount is rejected", "Refunds", "negative"],
  ["Refund of exactly the captured amount closes the charge", "Refunds", "boundary"],
  ["Payout fails gracefully when bank account is unverified", "Payouts", "negative"],
  ["3DS challenge renders inside iframe on Safari", "Authorization", "functional"],
  ["3DS timeout after 10 minutes declines the payment", "Authorization", "boundary"],
  ["Duplicate Idempotency-Key returns the original response", "Charges", "functional"],
  ["Charge endpoint rejects SQL metacharacters in description", "Charges", "security"],
  ["Settlement report totals match ledger within 0.01", "Settlement", "functional"],
  ["Biometric login falls back to PIN after 3 failures", "Auth", "functional"],
  ["P2P transfer to unknown contact sends invite SMS", "Transfers", "functional"],
  ["Transfer amount field rejects more than 2 decimals", "Transfers", "boundary"],
  ["Freeze card blocks new authorizations immediately", "Cards", "functional"],
  ["Statement PDF is screen-reader accessible", "Statements", "accessibility"],
  ["Card transaction push arrives within 5 seconds", "Notifications", "performance"],
  ["Offline banner shows last sync time", "Accounts", "usability"],
  ["Live ID capture rejects blurry images", "KYC", "negative"],
  ["UBO form requires at least one owner over 25%", "KYB", "boundary"],
  ["Low-risk merchant is auto-approved under 2 minutes", "Risk", "performance"],
  ["Magic link expires after 24 hours", "Flow", "security"],
  ["Webhook with invalid signature returns 401", "Webhooks", "security"],
  ["List endpoint returns next_cursor until exhausted", "Core", "functional"],
  ["429 response includes Retry-After header", "Core", "functional"],
  ["Client credentials token expires after 1 hour", "Auth", "security"],
  ["Error object includes doc_url and request_id", "Core", "functional"],
  ["Support agent without role cannot open dispute queue", "Access", "security"],
  ["Audit log CSV export handles 100k rows", "Audit", "performance"],
  ["Bulk refund shows per-row result summary", "Support", "usability"],
  ["Login form announces errors to screen readers", "Auth", "accessibility"],
  ["Payment form is usable at 200% zoom", "Authorization", "accessibility"],
]
const folders = ["Smoke", "Regression", "Release 4.12", "Edge cases", "API contract", "Accessibility"]
const runStatuses: RunStatus[] = ["passed", "passed", "passed", "passed", "passed", "failed", "failed", "blocked", "skipped", "untested"]

export const testCases: TestCase[] = Array.from({ length: 72 }, (_, i) => {
  const [title, module, type] = caseTemplates[i % caseTemplates.length]
  const req = requirements.find((r) => r.module === module) ?? requirements[i % requirements.length]
  const proj = req.project
  const variant = Math.floor(i / caseTemplates.length)
  return {
    key: `${proj}-TC-${200 + i}`,
    project: proj,
    title: variant === 0 ? title : `${title} (${["Android", "iOS", "Web"][variant % 3]})`,
    type,
    priority: pick(["critical", "high", "high", "medium", "medium", "medium", "low"] as const),
    automation: pick(["manual", "automated", "automated", "to_automate"] as const),
    status: pick(["ready", "ready", "ready", "ready", "draft", "deprecated"] as const),
    module,
    folder: pick(folders),
    owner: pick(["u1", "u2", "u5", "u9"]),
    lastRun: pick(runStatuses),
    lastRunAt: daysAgo(between(0, 14), between(0, 23)),
    requirement: req.key,
    source: pick(["manual", "ai", "ai", "import"] as const),
    tags: [pick(["smoke", "regression", "p0", "release", "edge"]), pick(["web", "mobile", "api"])],
    preconditions: "User is signed in as a merchant admin with a verified account and test card 4242 4242 4242 4242.",
    steps: [
      { action: "Open the relevant screen or endpoint in the staging environment", expected: "Screen loads without errors" },
      { action: "Enter the input described in the title", expected: "Field accepts the value and shows inline validation", data: "amount=49.99, currency=EUR" },
      { action: "Submit the request", expected: "A confirmation appears within 2 seconds" },
      { action: "Check the audit log and resulting record", expected: "Record matches input and audit entry exists" },
    ].slice(0, between(3, 4)),
    flaky: rand() < 0.1,
    version: between(1, 6),
    avgDuration: between(40, 600),
  }
})
export const testCaseByKey = (k: string) => testCases.find((c) => c.key === k)

// ---------------------------------------------------------------- defects
const defectTitles: [string, string][] = [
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
]
const statuses: DefectStatus[] = ["new", "new", "triaged", "in_progress", "in_progress", "in_review", "resolved", "closed", "reopened"]
export const defects: Defect[] = defectTitles.map(([title, module], i) => {
  const req = requirements.find((r) => r.module === module) ?? requirements[0]
  const age = between(0, 45)
  return {
    key: `${req.project}-D-${30 + i}`,
    project: req.project,
    title,
    severity: pick(["critical", "major", "major", "minor", "minor", "trivial"] as const),
    priority: pick(["critical", "high", "high", "medium", "low"] as const),
    status: pick(statuses),
    assignee: pick(["u3", "u6", "u3", "u7"]),
    reporter: pick(["u1", "u2", "u5"]),
    module,
    environment: pick(["Staging", "Staging", "Production", "QA", "Pre-prod"]),
    createdAt: daysAgo(age),
    updatedAt: daysAgo(Math.max(0, age - between(0, age))),
    linkedCase: testCases.find((c) => c.module === module)?.key,
    ageDays: age,
    aiDuplicateOf: i === 3 ? "MOB-D-34" : undefined,
    description: `Observed while executing the ${module.toLowerCase()} regression run. The behaviour differs from the acceptance criteria and reproduces consistently on the listed environment.`,
    steps: ["Sign in as a merchant admin on staging", `Open ${module} and repeat the action from the linked test case`, "Observe the result in the UI and in the API response"],
    expected: "The operation completes once and the resulting record matches the input.",
    actual: "The result is inconsistent with the input (see attachment and request ID in the log).",
    labels: [pick(["regression", "customer-reported", "release-blocker", "ux"]), module.toLowerCase()],
  }
})
export const defectByKey = (k: string) => defects.find((d) => d.key === k)

// ---------------------------------------------------------------- plans + executions
export const testPlans: TestPlan[] = [
  { key: "PAY-P-12", project: "PAY", name: "Payments v4.12 release", release: "v4.12", status: "active", owner: "u1", start: daysAgo(6), end: daysAgo(-4), total: 186, passed: 128, failed: 9, blocked: 4, untested: 45, environments: ["Staging", "Pre-prod"] },
  { key: "MOB-P-31", project: "MOB", name: "Mobile 2.31 regression", release: "2.31.0", status: "active", owner: "u2", start: daysAgo(3), end: daysAgo(-7), total: 244, passed: 102, failed: 18, blocked: 7, untested: 117, environments: ["iOS 19", "Android 16"] },
  { key: "API-P-4", project: "API", name: "API v3 beta hardening", release: "3.0-beta.4", status: "active", owner: "u3", start: daysAgo(10), end: daysAgo(-2), total: 132, passed: 88, failed: 21, blocked: 3, untested: 20, environments: ["Sandbox"] },
  { key: "ONB-P-8", project: "ONB", name: "Onboarding 1.8 sign-off", release: "1.8", status: "completed", owner: "u5", start: daysAgo(21), end: daysAgo(12), total: 96, passed: 93, failed: 1, blocked: 0, untested: 2, environments: ["Staging"] },
  { key: "ADM-P-5", project: "ADM", name: "Console December release", release: "2026.12", status: "draft", owner: "u7", start: daysAgo(-3), end: daysAgo(-14), total: 74, passed: 0, failed: 0, blocked: 0, untested: 74, environments: ["Staging"] },
  { key: "PAY-P-11", project: "PAY", name: "Payments v4.11 release", release: "v4.11", status: "archived", owner: "u1", start: daysAgo(40), end: daysAgo(30), total: 171, passed: 166, failed: 2, blocked: 1, untested: 2, environments: ["Staging", "Pre-prod"] },
]

export const executions: Execution[] = testCases.slice(0, 48).map((c, i) => {
  const plan = testPlans.find((p) => p.project === c.project && p.status === "active") ?? testPlans[0]
  const status = pick(["passed", "passed", "passed", "failed", "blocked", "untested", "untested", "in_progress", "skipped"] as const)
  return {
    id: `RUN-${5400 + i}`,
    plan: plan.key,
    caseKey: c.key,
    title: c.title,
    assignee: pick(["u1", "u2", "u5", "u9"]),
    status,
    environment: pick(plan.environments),
    duration: status === "untested" ? 0 : between(30, 900),
    executedAt: daysAgo(between(0, 5), between(0, 23)),
    defects: status === "failed" ? between(1, 2) : 0,
    priority: c.priority,
  }
})

// ---------------------------------------------------------------- notifications, activity, tasks
export const notifications: Notification[] = [
  { id: "n1", type: "mention", title: "Sofia mentioned you", body: "“@maya can you confirm the ledger totals after the fix in PAY-D-30?”", at: daysAgo(0, 0.2), read: false, actor: "u3", href: "/defects/PAY-D-30" },
  { id: "n2", type: "ai", title: "AI generated 18 test cases", body: "From PAY-R-103 “3-D Secure 2 challenge for EU cards”. 14 ready for review.", at: daysAgo(0, 0.6), read: false, href: "/ai/history" },
  { id: "n3", type: "run", title: "Regression run finished with 3 failures", body: "Payments smoke on Staging: 61 passed, 3 failed, 1 blocked.", at: daysAgo(0, 1.5), read: false, href: "/test-execution" },
  { id: "n4", type: "assignment", title: "Arjun assigned you 12 test runs", body: "Mobile 2.31 regression, cycle 2 (iOS 19).", at: daysAgo(0, 3), read: false, actor: "u2", href: "/tasks" },
  { id: "n5", type: "defect", title: "Critical defect reported", body: "API-D-39 “Cursor pagination skips records with equal created_at”.", at: daysAgo(0, 5), read: true, actor: "u5", href: "/defects" },
  { id: "n6", type: "ai", title: "Possible duplicate detected", body: "MOB-D-33 looks 92% similar to MOB-D-34. Review before triage.", at: daysAgo(0, 8), read: true, href: "/defects" },
  { id: "n7", type: "system", title: "Jira sync completed", body: "128 issues synced to project PAY. 2 conflicts need attention.", at: daysAgo(1, 2), read: true, href: "/integrations" },
  { id: "n8", type: "mention", title: "Liam mentioned you", body: "“Coverage for ONB-R-115 looks good. Can we sign off today?”", at: daysAgo(1, 6), read: true, actor: "u4", href: "/requirements" },
  { id: "n9", type: "run", title: "Test plan completed", body: "Onboarding 1.8 sign-off: 97% pass rate.", at: daysAgo(2), read: true, href: "/test-plans" },
  { id: "n10", type: "system", title: "Your AI credits are 72% used", body: "Resets on January 1. Upgrade for higher limits.", at: daysAgo(3), read: true, href: "/settings/subscription" },
]

export const activity: Activity[] = [
  { id: "a1", actor: "u3", verb: "resolved", target: "PAY-D-30 Partial refund double-counts fees", targetHref: "/defects/PAY-D-30", at: daysAgo(0, 0.3), kind: "defect" },
  { id: "a2", actor: "u1", verb: "accepted 14 AI test cases for", target: "PAY-R-103 3-D Secure 2 challenge", targetHref: "/ai/history", at: daysAgo(0, 0.7), kind: "ai" },
  { id: "a3", actor: "u2", verb: "failed", target: "MOB-TC-210 Transfer amount field rejects more than 2 decimals", targetHref: "/test-cases/MOB-TC-211", at: daysAgo(0, 1.2), kind: "run" },
  { id: "a4", actor: "u5", verb: "reported", target: "API-D-41 Cursor pagination skips records", targetHref: "/defects", at: daysAgo(0, 2.5), kind: "defect" },
  { id: "a5", actor: "u4", verb: "approved requirement", target: "ONB-R-115 Auto-approve low-risk merchants", targetHref: "/requirements", at: daysAgo(0, 4), kind: "requirement" },
  { id: "a6", actor: "u1", verb: "started test plan", target: "Payments v4.12 release", targetHref: "/test-plans", at: daysAgo(0, 6), kind: "plan" },
  { id: "a7", actor: "u2", verb: "updated 8 steps in", target: "MOB-TC-209 Biometric login falls back to PIN", targetHref: "/test-cases", at: daysAgo(1), kind: "case" },
  { id: "a8", actor: "u7", verb: "closed", target: "ADM-D-42 Dispute queue visible to read-only agents", targetHref: "/defects", at: daysAgo(1, 4), kind: "defect" },
]

export const tasks: Task[] = [
  { id: "t1", title: "Execute iOS cycle 2 (12 runs)", kind: "run", ref: "MOB-P-31", href: "/test-execution", project: "MOB", due: daysAgo(-1), priority: "high", status: "in_progress", estimate: "3h" },
  { id: "t2", title: "Review 14 AI-generated cases for 3DS", kind: "ai_review", ref: "PAY-R-103", href: "/ai/studio", project: "PAY", due: daysAgo(0), priority: "high", status: "todo", estimate: "45m" },
  { id: "t3", title: "Verify fix: Partial refund double-counts fees", kind: "defect", ref: "PAY-D-30", href: "/defects/PAY-D-30", project: "PAY", due: daysAgo(0), priority: "critical", status: "todo", estimate: "30m" },
  { id: "t4", title: "Approve acceptance criteria for UBO form", kind: "requirement", ref: "ONB-R-114", href: "/requirements", project: "ONB", due: daysAgo(-2), priority: "medium", status: "todo", estimate: "20m" },
  { id: "t5", title: "Peer review: webhook signature cases", kind: "review", ref: "API-TC-220", href: "/test-cases/API-TC-220", project: "API", due: daysAgo(-3), priority: "medium", status: "todo", estimate: "30m" },
  { id: "t6", title: "Re-run blocked payout cases after deploy", kind: "run", ref: "PAY-P-12", href: "/test-execution", project: "PAY", due: daysAgo(-1), priority: "high", status: "todo", estimate: "1h" },
  { id: "t7", title: "Triage 6 new defects from mobile beta", kind: "defect", ref: "MOB", href: "/defects", project: "MOB", due: daysAgo(1), priority: "high", status: "in_progress", estimate: "1h" },
  { id: "t8", title: "Sign off Onboarding 1.8 test report", kind: "review", ref: "ONB-P-8", href: "/analytics/reports", project: "ONB", due: daysAgo(2), priority: "low", status: "done", estimate: "15m" },
  { id: "t9", title: "Update smoke suite for API v3 beta 4", kind: "run", ref: "API-P-4", href: "/regression", project: "API", due: daysAgo(3), priority: "medium", status: "done", estimate: "2h" },
]

// ---------------------------------------------------------------- AI
export const aiGenerations: AiGeneration[] = [
  { id: "ai-981", kind: "test_cases", title: "3-D Secure 2 challenge for EU cards", source: "PAY-R-103", project: "PAY", by: "u1", at: daysAgo(0, 0.7), status: "partially_accepted", produced: 18, accepted: 14, tokens: 48210, durationSec: 41, model: "claude-opus-5-5", confidence: 0.91 },
  { id: "ai-980", kind: "edge_cases", title: "Transfer amount boundaries", source: "MOB-R-108", project: "MOB", by: "u2", at: daysAgo(0, 3), status: "completed", produced: 11, accepted: 11, tokens: 21980, durationSec: 19, model: "claude-opus-5-5", confidence: 0.88 },
  { id: "ai-979", kind: "defect_draft", title: "Defect draft from failed run RUN-5412", source: "RUN-5412", project: "MOB", by: "u2", at: daysAgo(0, 4), status: "completed", produced: 1, accepted: 1, tokens: 6120, durationSec: 6, model: "claude-opus-5-5", confidence: 0.84 },
  { id: "ai-978", kind: "regression_selection", title: "Regression scope for PR #2291 (ledger fees)", source: "github:acme/payments#2291", project: "PAY", by: "u1", at: daysAgo(1), status: "completed", produced: 38, accepted: 31, tokens: 73400, durationSec: 58, model: "claude-opus-5-5", confidence: 0.86 },
  { id: "ai-977", kind: "requirement_review", title: "Quality check: OAuth client credentials", source: "API-R-120", project: "API", by: "u3", at: daysAgo(1, 5), status: "completed", produced: 6, accepted: 4, tokens: 9050, durationSec: 9, model: "claude-opus-5-5", confidence: 0.79 },
  { id: "ai-976", kind: "test_cases", title: "Webhook signature verification", source: "API-R-117", project: "API", by: "u2", at: daysAgo(2), status: "failed", produced: 0, accepted: 0, tokens: 1200, durationSec: 3, model: "claude-opus-5-5", confidence: 0 },
  { id: "ai-975", kind: "risk_analysis", title: "Release risk: Mobile 2.31", source: "MOB-P-31", project: "MOB", by: "u7", at: daysAgo(2, 6), status: "completed", produced: 9, accepted: 9, tokens: 33100, durationSec: 27, model: "claude-opus-5-5", confidence: 0.83 },
  { id: "ai-974", kind: "test_cases", title: "UBO declaration form", source: "ONB-R-114", project: "ONB", by: "u5", at: daysAgo(3), status: "completed", produced: 15, accepted: 12, tokens: 39870, durationSec: 33, model: "claude-opus-5-5", confidence: 0.9 },
  { id: "ai-973", kind: "edge_cases", title: "Cursor pagination edge cases", source: "API-R-118", project: "API", by: "u3", at: daysAgo(4), status: "running", produced: 4, accepted: 0, tokens: 8800, durationSec: 12, model: "claude-opus-5-5", confidence: 0.74 },
]

export const savedResults: SavedResult[] = [
  { id: "s1", title: "3DS edge-case matrix (EU issuers)", kind: "edge_cases", project: "PAY", savedBy: "u1", at: daysAgo(0, 2), items: 22, tags: ["3ds", "release-4.12"], summary: "Frictionless vs challenge flows, timeouts, issuer outages and exemptions across 9 EU issuers.", pinned: true },
  { id: "s2", title: "Mobile 2.31 release risk report", kind: "risk_analysis", project: "MOB", savedBy: "u7", at: daysAgo(2, 6), items: 9, tags: ["release", "risk"], summary: "Top risks: transfers on slow networks, Face ID regression, statement PDF month boundary.", pinned: true },
  { id: "s3", title: "Ledger fee regression scope", kind: "regression_selection", project: "PAY", savedBy: "u1", at: daysAgo(1), items: 31, tags: ["ledger"], summary: "31 cases ranked by change impact for PR #2291, estimated 2h 40m manual effort.", pinned: false },
  { id: "s4", title: "OAuth requirement review notes", kind: "requirement_review", project: "API", savedBy: "u3", at: daysAgo(1, 5), items: 6, tags: ["auth"], summary: "Missing token revocation criteria, ambiguous scope naming, no rate-limit behaviour defined.", pinned: false },
  { id: "s5", title: "UBO form negative cases", kind: "test_cases", project: "ONB", savedBy: "u5", at: daysAgo(3), items: 12, tags: ["kyb", "negative"], summary: "Ownership percentages, missing documents, sanctioned names and duplicate owners.", pinned: false },
  { id: "s6", title: "Transfer amount boundaries", kind: "edge_cases", project: "MOB", savedBy: "u2", at: daysAgo(0, 3), items: 11, tags: ["transfers"], summary: "Decimal precision, max daily limits, currency rounding and paste handling.", pinned: false },
]

// ---------------------------------------------------------------- regression
export const regressionSuites: RegressionSuite[] = [
  { id: "rs1", name: "Payments smoke", project: "PAY", kind: "static", cases: 65, lastRun: daysAgo(0, 1.5), passRate: 93.8, avgDuration: "18m", owner: "u1", trend: [96, 97, 95, 98, 94, 96, 93.8], status: "healthy" },
  { id: "rs2", name: "Payments full regression", project: "PAY", kind: "rule_based", cases: 312, lastRun: daysAgo(1), passRate: 91.2, avgDuration: "2h 40m", owner: "u1", trend: [90, 92, 91, 93, 92, 90, 91.2], status: "healthy" },
  { id: "rs3", name: "Mobile critical paths", project: "MOB", kind: "static", cases: 88, lastRun: daysAgo(0, 4), passRate: 84.1, avgDuration: "1h 05m", owner: "u2", trend: [91, 89, 88, 86, 87, 85, 84.1], status: "flaky" },
  { id: "rs4", name: "API contract suite", project: "API", kind: "rule_based", cases: 141, lastRun: daysAgo(0, 6), passRate: 76.6, avgDuration: "12m", owner: "u3", trend: [88, 84, 82, 80, 79, 78, 76.6], status: "failing" },
  { id: "rs5", name: "AI-selected: ledger change", project: "PAY", kind: "ai_selected", cases: 31, lastRun: daysAgo(1), passRate: 96.7, avgDuration: "2h 40m", owner: "u1", trend: [0, 0, 0, 0, 0, 94, 96.7], status: "healthy" },
  { id: "rs6", name: "Onboarding happy paths", project: "ONB", kind: "static", cases: 42, lastRun: daysAgo(3), passRate: 100, avgDuration: "25m", owner: "u5", trend: [98, 100, 100, 97, 100, 100, 100], status: "healthy" },
]

// ---------------------------------------------------------------- integrations
export const integrations: Integration[] = [
  { id: "jira", name: "Jira", category: "Issue tracking", description: "Two-way sync of defects and requirements with Jira issues.", connected: true, color: "#2684FF", letter: "J", lastSync: daysAgo(0, 0.5), popular: true },
  { id: "github", name: "GitHub", category: "Source control", description: "Link PRs to test runs and use diffs for AI regression selection.", connected: true, color: "#F1F3F8", letter: "G", lastSync: daysAgo(0, 1), popular: true },
  { id: "slack", name: "Slack", category: "Communication", description: "Post run results, critical defects and daily quality digests.", connected: true, color: "#E01E5A", letter: "S", lastSync: daysAgo(0, 2), popular: true },
  { id: "linear", name: "Linear", category: "Issue tracking", description: "Create Linear issues from defects with full reproduction context.", connected: false, color: "#5E6AD2", letter: "L" },
  { id: "gitlab", name: "GitLab", category: "Source control", description: "Merge request status and pipeline results on test runs.", connected: false, color: "#FC6D26", letter: "G" },
  { id: "gha", name: "GitHub Actions", category: "CI/CD", description: "Import automated test results (JUnit, Playwright) from workflows.", connected: true, color: "#2088FF", letter: "A", lastSync: daysAgo(0, 3) },
  { id: "playwright", name: "Playwright", category: "Automation", description: "Map Playwright specs to test cases and import traces.", connected: false, color: "#2EAD33", letter: "P", popular: true },
  { id: "cypress", name: "Cypress", category: "Automation", description: "Upload Cypress runs and link failures to defects.", connected: false, color: "#69D3A7", letter: "C" },
  { id: "teams", name: "Microsoft Teams", category: "Communication", description: "Channel notifications for runs and defects.", connected: false, color: "#6264A7", letter: "T" },
  { id: "okta", name: "Okta SSO", category: "Identity", description: "SAML single sign-on and SCIM user provisioning.", connected: false, color: "#007DC1", letter: "O" },
  { id: "jenkins", name: "Jenkins", category: "CI/CD", description: "Trigger suites and collect results from Jenkins pipelines.", connected: false, color: "#D33833", letter: "J" },
  { id: "sentry", name: "Sentry", category: "Automation", description: "Turn production errors into defect drafts with stack traces.", connected: false, color: "#A78BFA", letter: "S" },
]

// ---------------------------------------------------------------- analytics series
export const executionTrend = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(NOW - (29 - i) * 86400000)
  const base = 140 + Math.round(Math.sin(i / 3) * 30) + i * 3
  const failed = Math.max(4, Math.round(base * (0.12 - i * 0.002) + (rand() * 6 - 3)))
  const blocked = Math.round(base * 0.03 + rand() * 3)
  return {
    date: d.toISOString().slice(0, 10),
    label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    passed: base - failed - blocked,
    failed,
    blocked,
  }
})

export const testDistribution = [
  { name: "Functional", value: 812, color: "var(--chart-1)" },
  { name: "Negative", value: 341, color: "var(--chart-2)" },
  { name: "Boundary", value: 198, color: "var(--chart-3)" },
  { name: "Security", value: 126, color: "var(--chart-4)" },
  { name: "Performance", value: 87, color: "var(--chart-5)" },
  { name: "Accessibility", value: 59, color: "var(--muted-foreground)" },
]

export const defectSeverity = [
  { severity: "Critical", open: 7, resolved: 19, color: "var(--danger)" },
  { severity: "Major", open: 31, resolved: 64, color: "var(--warning)" },
  { severity: "Minor", open: 58, resolved: 102, color: "var(--info)" },
  { severity: "Trivial", open: 23, resolved: 47, color: "var(--muted-foreground)" },
]

export const kpis = {
  passRate: { value: 91.4, delta: 2.1, series: [86, 88, 87, 89, 90, 89, 91.4] },
  executed: { value: 4182, delta: 12.4, series: [3100, 3300, 3550, 3420, 3800, 3950, 4182] },
  openDefects: { value: 119, delta: -8.3, series: [140, 138, 131, 129, 125, 122, 119] },
  coverage: { value: 78, delta: 4.0, series: [70, 71, 73, 74, 75, 77, 78] },
  aiAccepted: { value: 342, delta: 31.0, series: [120, 160, 190, 230, 260, 300, 342] },
  mttr: { value: 2.4, delta: -0.6, series: [3.6, 3.4, 3.1, 3.0, 2.8, 2.6, 2.4] },
}

export const defectTrend = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(NOW - (11 - i) * 7 * 86400000)
  return {
    label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    opened: between(18, 42),
    closed: between(20, 46),
  }
})

export const moduleHeat = ["Refunds", "Payouts", "Authorization", "Charges", "Transfers", "Cards", "KYC", "Webhooks", "Core", "Auth"].map((m) => ({
  module: m,
  critical: between(0, 3),
  major: between(0, 8),
  minor: between(1, 12),
  density: Number((rand() * 2.4 + 0.2).toFixed(1)),
}))

export const plans = [
  { id: "free", name: "Free", price: 0, seats: "Up to 3 users", ai: "500 AI credits / mo", features: ["1 project", "Test cases and runs", "Basic defect tracking", "Community support"] },
  { id: "team", name: "Team", price: 29, seats: "Per user / month", ai: "3,000 AI credits / mo", features: ["Unlimited projects", "Test plans and cycles", "Jira, GitHub, Slack", "Analytics dashboards", "Email support"] },
  { id: "business", name: "Business", price: 59, seats: "Per user / month", ai: "10,000 AI credits / mo", features: ["Everything in Team", "AI regression selection", "SSO (SAML) and SCIM", "Audit log and roles", "Priority support"] },
  { id: "enterprise", name: "Enterprise", price: -1, seats: "Custom", ai: "Custom AI limits", features: ["Everything in Business", "Data residency", "Dedicated success manager", "Custom contracts and SLA"] },
]

export const invoices = [
  { id: "INV-2026-012", date: daysAgo(13), amount: 1534, status: "paid" as const, seats: 26 },
  { id: "INV-2026-011", date: daysAgo(44), amount: 1416, status: "paid" as const, seats: 24 },
  { id: "INV-2026-010", date: daysAgo(74), amount: 1416, status: "paid" as const, seats: 24 },
  { id: "INV-2026-009", date: daysAgo(105), amount: 1298, status: "paid" as const, seats: 22 },
  { id: "INV-2026-008", date: daysAgo(135), amount: 1298, status: "refunded" as const, seats: 22 },
]
