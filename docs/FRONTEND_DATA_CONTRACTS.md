# BugSense — Frontend Data Contracts

Status: Draft v0.1 · 2026-12-14 · Written by the frontend thread for the backend (Phase 0+) thread.

This lists what each built page reads and which actions it calls, so backend modules can expose matching
`queries.ts` (RSC loaders) and `actions.ts` (Server Actions). The frontend currently reads temporary sample
data from `src/mocks/data.ts`; each page will switch to the real loader as its module lands.

## 1. How pages will consume the backend

- Every route is `page.tsx` (Server Component) + `view.tsx` (client). The server page will call the module's
  query with the tenant context and pass plain, serialisable DTOs to the view as props. No Prisma objects,
  `Date` → ISO string, `Decimal` → number.
- Mutations are Server Actions imported by client views. Expected return shape (so toasts and form errors work
  uniformly):
  ```ts
  type ActionResult<T = void> =
    | { ok: true; data: T }
    | { ok: false; error: { code: "VALIDATION" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "RATE_LIMITED" | "INTERNAL"; message: string; fieldErrors?: Record<string, string[]> } }
  ```
- Zod schemas from `modules/x/schemas.ts` will be reused client-side for form validation.
- Lists: the frontend tables (TanStack) sort, filter and paginate client-side today. For lists that can exceed
  ~1,000 rows (test cases, runs, defects, audit) please accept `{ q?, filters?, sort?, cursor?, limit? }` and
  return `{ items, nextCursor, total }`.
- Permissions: each DTO for a project-scoped page should include `can: Partial<Record<ProjectPermission, boolean>>`
  (computed with `core/rbac` `can()`), so the UI can hide controls. Services still enforce.
- Routes are flat today (`/test-cases`, `/defects/PAY-D-30`). They will move under `/[org]/p/[projectKey]/…`
  once the tenant context exists; the "current org" and "current user" come from a shell loader (see §3.0).

## 2. Enums (agreed with backend, 2026-12-14)

The frontend maps these to labels (lower-case mock values map 1:1):

| Concept | Values |
|---|---|
| Priority | CRITICAL, HIGH, MEDIUM, LOW |
| Defect severity | BLOCKER, CRITICAL, MAJOR, MINOR, TRIVIAL |
| Defect status | NEW, TRIAGED, IN_PROGRESS, IN_REVIEW, RESOLVED, READY_FOR_RETEST, VERIFIED, CLOSED, REOPENED, WONT_FIX, DUPLICATE |
| Execution status | UNTESTED, IN_PROGRESS, PASSED, FAILED, BLOCKED, SKIPPED |
| Roles | OrgRole + ProjectRole. Team page shows one role per member: org OWNER/ADMIN, else their project role |

Other decisions: My Tasks is a computed query (no Task table), so quick-add/snooze/delete on My Tasks become
UI-only until a table exists. ProjectStar (userId+projectId) exists. Saved AI results = AIGeneration with
`pinned`, `savedAt`, `tags`. Each module exposes `src/modules/<module>/queries.ts` and `actions.ts`, plus REST
under `/api/v1`. Dev auth: `AUTH_DEV_USER_EMAIL` in `.env.local`.

## 3. Per page: reads and actions

Shapes are the minimum the UI renders. `UserRef = { id, name, avatarUrl?, initials }`. `ProjectRef = { key, name, color? }`.

### 3.0 App shell (every page)
- Read `getShellContext()` → `{ user: UserRef & { email }, org: { id, name, slug, plan }, projects: ProjectRef[], unreadNotifications: number, aiCredits: { used, limit } }`
- Command palette search: `search(q)` → `{ type: "requirement" | "testcase" | "defect" | "plan" | "project", key, title, href }[]` (FTS/trigram per §4 of DB design).

### 3.1 Dashboard
- Reads: KPI tiles `{ passRate, executed, openDefects, coverage }` each `{ value, delta, series: number[] }` (last 7 snapshots); execution trend 30d `{ date, passed, failed, blocked }[]`; test type distribution; defect severity counts; my active plans (TestPlan summary, below); recent activity feed `{ id, actor: UserRef, verb, target, targetHref, at, kind }[]` (from AuditLog); requirements needing review.
- Actions: none beyond navigation.

### 3.2 My Tasks
- Read `listMyWork(userId)` → items `{ id, kind: "run" | "review" | "defect" | "requirement" | "ai_review", title, ref, href, project, due?, priority, status: "todo" | "in_progress" | "done", estimate? }`. Derivable from assigned TestRuns, defects assigned, AI drafts awaiting review. Computed only (no Task table).
- Actions: none of its own; "complete" routes to the underlying item (run, defect, AI review).

### 3.3 Notifications
- Read `listNotifications({ filter })` → `{ id, type: "mention" | "assignment" | "defect" | "ai" | "run" | "system", title, body, at, readAt?, actor?: UserRef, href }`; `getNotificationPreferences()` → `{ type, inApp, email }[]`.
- Actions: `markRead(ids)`, `markUnread(ids)`, `deleteNotifications(ids)` (UI offers undo → soft delete or `restore(ids)`), `markAllRead()`, `setNotificationPreference(type, { inApp?, email? })`.

### 3.4 Projects / Project details
- Read `listProjects()` → `{ key, name, description, lead: UserRef, color, passRate, coverage, openDefects, caseCount, requirementCount, members: UserRef[], health: "healthy" | "at_risk" | "critical", currentRelease?, updatedAt, starred }`. Health/passRate/coverage from MetricSnapshot. `starred` is per user (needs a small `ProjectStar` table or user setting).
- Read `getProject(key)` → above + 30-day pass-rate series, release readiness gates `{ label, met: boolean, detail }[]`, active plans, members with project roles.
- Actions: `createProject({ name, key, description, template? })`, `updateProject(key, …)`, `archiveProject(key)`, `deleteProject(key)` (type-to-confirm in UI), `toggleStar(key)`, `addProjectMember(key, userId, role)`, `changeProjectMemberRole`, `removeProjectMember`.

### 3.5 Requirements
- Read `listRequirements(project?)` → `{ key, project, title, type, priority, status, coverage (0–100), linkedCaseCount, owner: UserRef, module, updatedAt, aiQualityScore?, criteria: string[] }`.
- Actions: `createRequirement`, `updateRequirement` (new version), `setRequirementStatus`, `deleteRequirement`, `runQualityCheck(key)` (AI job), `bulkSetStatus(keys, status)`, `bulkDelete(keys)`.

### 3.6 Test cases / Test case details
- Read `listTestCases(project?)` → `{ key, project, title, type, priority, automationStatus, status, module, folder, owner: UserRef, lastRun: { status, at } | null, requirementKey?, source, tags, flaky: boolean, version, avgDurationSec }` (from CaseStats).
- Read `getTestCase(key)` → above + `preconditions, testData, steps: { ordinal, action, expected, data? }[]`, versions list, run history `{ runId, planKey, status, executedBy, at, durationSec }[]`, linked defects, comments, attachments.
- Actions: `createTestCase`, `updateTestCase` (new version), `cloneTestCase`, `deleteTestCase`, `bulkUpdate(keys, { priority?, owner?, status?, tags? })`, `bulkDelete`, `addToPlan(keys, planKey)`, `addComment`, `importCases(file)` / `exportCases(filter)`.

### 3.7 Test plans
- Read `listTestPlans(project?)` → `{ key, project, name, release, status, owner: UserRef, start, end, counts: { total, passed, failed, blocked, untested }, environments: string[] }`.
- Actions: `createTestPlan({ name, release, environments[], start, end, scope })`, `duplicatePlan`, `archivePlan` (+ undo = unarchive), `deletePlan`.

### 3.8 Test execution (runner)
- Read `getRunQueue(planKey)` → runs `{ id, caseKey, title, priority, status, assignee: UserRef, environment, durationSec, executedAt?, defectCount, steps: { action, expected, data?, result?: RunStatus }[], preconditions }` (steps from the snapshotted TestCaseVersion).
- Actions: `recordStepResult(runId, stepId, status, actualResult?)` (called per keypress, so keep it fast), `completeRun(runId, { status, actualResult?, durationSec })`, `resetRun(runId)`, `uploadRunAttachment(runId)` (presigned URL), `createDefectFromRun(runId, draft)`.

### 3.9 Defects / Defect details
- Read `listDefects(project?)` → `{ key, project, title, severity, priority, status, assignee?: UserRef, reporter: UserRef, module, environment, createdAt, updatedAt, ageDays, linkedCaseKey?, aiDuplicateOf?, labels }`.
- Read `getDefect(key)` → above + `description, stepsToReproduce: string[], expected, actual`, status history, comments, attachments.
- Actions: `createDefect`, `updateDefect`, `transitionDefect(key, toStatus, note?)`, `assignDefect`, `bulkAssign`, `bulkTransition`, `bulkDelete`, `markDuplicate(key, ofKey)`, `addComment`, `aiDraftDefect(runId)`.

### 3.10 Regression
- Read `listRegressionSuites(project?)` → `{ id, name, project, kind, caseCount, lastRunAt?, passRate, avgDurationSec, owner: UserRef, trend: number[], status: "healthy" | "flaky" | "failing" }`; flaky cases from CaseStats `{ key, title, flakyScore, failures30d }`.
- Actions: `createSuite({ name, kind, caseKeys | rule })`, `runSuite(id, planOrEnv)` (creates a TestCycle; UI shows progress, so return a cycle id and expose progress), `quarantineCases(keys)`, `aiSelectRegression({ prUrl | diff })` → AI job → ranked `{ caseKey, title, riskScore, reason }[]`.

### 3.11 AI Testing Studio / History / Saved
- Studio: `startAiJob({ type, requirementKey?, context?, options: { negative, boundary, security, accessibility }, maxResults })` → job id; stream drafts as they arrive (Route Handler with SSE or polling `getAiJob(id)` → `{ status, drafts: AiDraftTestCase[] }`). Draft = `{ id, title, type, priority, steps[], confidence, rationale }`.
- Studio actions: `reviewDraft(id, "accept" | "reject", edits?)`, `acceptAll(jobId)`, `addAcceptedToProject(jobId, projectKey)`, `cancelAiJob(id)`, `saveAiResult(jobId, { title, tags })`.
- History read: `listAiJobs()` → `{ id, kind, title, source, project, by: UserRef, at, status, produced, accepted, tokens, durationSec, model, confidence }`. Actions: `rerunAiJob(ids)`, `deleteAiJobs(ids)`.
- Saved read: `listSavedResults()` → `{ id, title, kind, project, savedBy: UserRef, at, itemCount, tags, summary, pinned }`. Actions: `pinSaved(id, bool)`, `deleteSaved(id)` (+ undo), `exportSavedMarkdown(id)`. Needs a `SavedAiResult` table (not in DB design yet).
- Sidebar credits: `{ used, limit }` from AiUsage vs `aiMonthlyTokenBudget`.

### 3.12 Analytics (Quality, Coverage, Defects, Reports)
All take `{ project?: key, range: "7d" | "14d" | "30d" | "4w" | "8w" | "12w" }` and read MetricSnapshot / aggregates:
- Quality: KPI tiles (pass rate, escape rate, defects per 100 cases, mean time to resolve) with deltas and series; daily `{ date, passed, failed, blocked }`; quality score `{ score, parts: { passRate, coverage, escapes, criticals } }`; per-project scorecard; failure hotspots `{ module, failedRuns }`.
- Coverage: coverage by project `{ project, covered, partial, uncovered }`; automation split; module × type matrix of case counts; coverage gaps `{ requirementKey, title, priority, coverage }`.
- Defects: weekly `{ week, opened, closed }`; severity counts; module × severity heatmap; root cause counts; aging buckets; per-assignee open/closed.
- Reports: `listReports()` → `{ id, name, type, plan?, project, createdBy, at, format }`; `listScheduledReports()`. Actions: `createReport({ type, project, plan?, range, format })`, `scheduleReport`, `deleteReport`, `createShareLink(id)`.
- Export CSV is client-side today (`src/lib/download.ts`) from the loaded rows; no endpoint needed unless the data is paginated.

### 3.13 Team members
- Read `listMembers()` → `{ id, name, email, avatarUrl?, role, status: "active" | "invited" | "deactivated", lastActiveAt?, projects: ProjectRef[] }` (Membership + Invitation).
- Actions: `inviteMembers({ emails[], role, projectKeys[] })` (server re-validates duplicates), `resendInvite(id)`, `revokeInvite(id)`, `changeRole(userId, role)`, `deactivateMember(userId)`, `reactivateMember(userId)`, bulk variants.

### 3.14 Integrations
- Read `listIntegrations()` → `{ id, provider, name, category, connected, lastSyncAt?, settings }`; `listWebhooks()` → `{ id, url, events[], active, lastDelivery? }`.
- Actions: `connectIntegration(provider)` → OAuth redirect URL, `updateIntegrationSettings`, `syncNow(id)`, `disconnect(id)`, `createWebhook({ url, events })` → `{ secret }` (shown once), `toggleWebhook`, `sendTestWebhook`, `deleteWebhook`. (v1.x per roadmap; UI can stay on sample data until then.)

### 3.15 Workspace settings
- Read `getOrgSettings()` → `{ name, slug, logoUrl?, timezone, defaults: { priority, caseTemplate, requireReview, … }, customFields: { id, entity, label, type, required }[], security: { sso, enforce2fa, sessionTimeout, allowedDomains[] } }`.
- Actions: `updateOrgSettings(patch)`, `uploadOrgLogo()` (presigned), `createCustomField`, `deleteCustomField`, `transferOwnership(userId)`, `deleteOrganization(slugConfirm)`.

### 3.16 Personal settings
- Read `getMyProfile()` → `{ name, email, title, avatarUrl?, timezone, locale, preferences: { theme, density, shortcuts, … }, twoFactorEnabled, sessions: { id, device, location, lastActiveAt, current }[] }`.
- Actions: `updateProfile`, `updatePreferences`, `changePassword`, `setTwoFactor`, `revokeSession(id)`. With Clerk, password/2FA/sessions may be delegated to Clerk components; the UI will adapt.

### 3.17 Subscription
- Read `getBilling()` → `{ plan, interval, seats: { used, limit }, aiCredits: { used, limit }, storage: { usedGb, limitGb }, paymentMethod?: { brand, last4, exp }, invoices: { id, date, amount, status, seats, url }[] }`.
- Actions: `changePlan(planId, interval)` (→ checkout URL), `openBillingPortal()`. No card data ever touches our UI.

## 4. Suggested order to wire

Matches the module dependency order in SYSTEM_ARCHITECTURE.md: shell context + auth → org/members (Team, Workspace, Personal) → projects → requirements → test cases → plans + execution → defects → AI generation → regression → analytics → notifications/tasks → integrations/billing.
