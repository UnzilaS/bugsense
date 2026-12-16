# BugSense backend

How the server side is organized, how to call it, and how it keeps tenants apart.
The schema is documented in [DATABASE.md](DATABASE.md); roles and permissions in [USER_ROLES.md](USER_ROLES.md).

## 1. Layers

```
src/
  app/api/v1/**/route.ts     REST Route Handlers: parse input, call one service, shape the response
  app/api/webhooks/clerk     Clerk → BugSense user/org/membership sync (signed)
  proxy.ts                   Makes the Clerk session available; blocks nothing by itself
  modules/<name>/
    schemas.ts               Zod input schemas and inferred types (safe to import in the browser)
    service.ts               Business logic and authorization (server only)
    repository.ts            Larger shared queries, where a module needs them
    queries.ts               Read loaders for Server Components (throw on error)
    actions.ts               Server Actions for forms and mutations (return ActionResult)
  server/
    auth/                    identity (Clerk or dev login), session (actor + org), authorize, clerk-sync
    db/                      Prisma client, tenant-scoped client, pagination, human keys
    http/                    route() wrapper, Server Action runner, error mapping, JSON serialization
    activity.ts, users.ts    Activity log + notifications; user references
  shared/                    Types shared with the frontend (ActionResult, Page, ListParams, Can) and Zod pieces
  core/                      RBAC matrix (permissions.ts), errors, tenant-scope extension
```

Modules: organization, projects, requirements, test-cases, test-plans, test-runs (runs and executions),
defects, regression, ai, notifications, activity, integrations, billing, analytics, tasks.

Rules every service follows:

1. It receives a `ServiceContext` (`ctx.actor`, `ctx.db`) and never touches the unscoped Prisma client.
2. It checks permission first: `authorize(ctx, "org:…")` or `requireProject(ctx, key, "defect:create")`.
   Projects the caller cannot see are reported as **not found**, so their existence does not leak.
3. It looks records up by project and key or id through `ctx.db`, which is limited to the caller's organization.
4. Writes that touch several tables run in one transaction; human keys are issued inside it.
5. Changes are recorded in `ActivityLog`; people affected get a `Notification` (never the person acting).

## 2. Calling the backend

### From React (Server Components and Server Actions)

```ts
import { listDefects } from "@/modules/defects/queries";            // server component
const page = await listDefects("PAY", { filters: { status: ["NEW", "TRIAGED"] }, limit: 25 });

import { createDefectAction } from "@/modules/defects/actions";     // client form
const result = await createDefectAction({ projectKey: "PAY", title: "…", severity: "MAJOR" });
if (!result.ok) showErrors(result.error.fieldErrors);
```

Every action returns `ActionResult<T>`: `{ ok: true, data }` or `{ ok: false, error: { code, message, fieldErrors? } }`.
Lists return `Page<T>`: `{ items, total, nextCursor }`. DTOs are plain JSON (dates as ISO strings).
Detail DTOs include a `can` map (for example `can["defect:triage"]`) so the UI can hide controls; the server checks again regardless.

### Over HTTP (REST)

- Base path `/api/v1`. JSON in and out.
- Success: `{ "data": … }`, status 200, or 201 for POST; 204 when there is nothing to return.
- Error: `{ "error": { "code", "message", "fieldErrors"? } }`.
- Path parameters win over body fields, so a body cannot redirect a write to another project.
- Lists accept `?q=`, `?limit=` (max 200), `?cursor=`, `?sort=field:asc,field2:desc`, and any other key as a filter (`?status=NEW,TRIAGED&severity=CRITICAL`). Unknown sort fields are ignored.
- Organization: the `x-bugsense-org` header (slug or id; refused with 403 if the caller isn't a member), then the workspace-switcher cookie, then Clerk's active organization, then the caller's first organization.

| Code | HTTP | When |
| --- | --- | --- |
| `UNAUTHENTICATED` | 401 | No valid session. |
| `FORBIDDEN` | 403 | Signed in but the role does not allow it, or the org is not yours. |
| `NOT_FOUND` | 404 | Missing, soft-deleted, or belongs to a project or org you cannot see. |
| `VALIDATION` | 422 | Input failed Zod validation (`fieldErrors` per field) or a business rule. |
| `CONFLICT` | 409 | Duplicate (unique key) or an action that no longer applies (closed run, reviewed draft). |
| `RATE_LIMITED` | 429 | Reserved for AI and API quotas. |
| `BUDGET_EXCEEDED` | 402 | Reserved for AI budget limits. |
| `INTERNAL` | 500 | Anything unexpected. The message is generic; details go to the server log only. |

Database errors are translated (unique → 409, missing → 404, bad reference → 422) and never echo SQL, table names or connection details.

## 3. Authentication

- **Production:** Clerk. `proxy.ts` runs `clerkMiddleware()` when `CLERK_SECRET_KEY` and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` are set. Users and organizations are mirrored by the webhook at `POST /api/webhooks/clerk` (verify with `CLERK_WEBHOOK_SIGNING_SECRET`). If a signed-in user arrives before the webhook, they are created just in time from Clerk's API. Clerk roles map `org:admin` → ADMIN, `org:member` → MEMBER, `org:owner` → OWNER, anything else → VIEWER; the person who creates an organization becomes its OWNER.
- **Roles.** Our database is the source of truth; Clerk only mirrors membership. Super Admin is `User.isSuperAdmin` (grant with `npm run super-admin -- grant <email>`): they can open any workspace as an Admin and every visit is written to its audit log. Organization Admin is org role OWNER or ADMIN. QA Lead, QA Engineer, Developer, Product and Viewer are workspace-wide project roles stored on `OrganizationMembership.defaultProjectRole`; a `ProjectMembership` row overrides it for one project. "Member (project access only)" has no default and sees only projects they are added to. See `src/core/rbac/workspace-roles.ts`.
- **Screens.** Custom Clerk flows (no Clerk UI): `/sign-in` (with email-code device check, TOTP, backup codes), `/sign-up` (email code verification), `/forgot-password`, `/accept-invitation` (Clerk invitation tickets), `/sso-callback` (Google), and the 7-step `/onboarding`. Settings → Personal → Security changes the password and lists or signs out sessions.
- **Clerk instance settings this relies on:** Organizations on, `force_organization_selection` off (our onboarding creates the workspace), email code verification at sign-up. Dev instance limit: 5 members per organization.
- **Local development without Clerk:** set `AUTH_DEV_USER_EMAIL=maya@acme.dev` (any seeded user) and run `npm run dev`. The env check refuses this variable when `NODE_ENV=production`, and the identity code ignores it in production too. With neither Clerk nor a dev user, every API call returns 401.
- Credentials (`DATABASE_URL`, Clerk keys, `ANTHROPIC_API_KEY`) are read only on the server through `src/env.ts`; none is exposed to the browser or returned in API errors.

## 4. What is real today and what comes next

Everything in the table below reads and writes the database, with authorization and tests. Three things are deliberately stubs for later phases:

- **The Claude call.** `requestGeneration` creates an AI task in `PENDING`. The AI worker (next phase, Inngest + `@anthropic-ai/sdk`, model `claude-opus-5-5`) will call `completeGeneration` / `failGeneration` and `appendAssistantMessage`. Review, accept/reject, saving and usage reporting already work on stored output.
- **File bytes.** `addAttachment` stores metadata and a per-org storage key; uploading the bytes to R2 with a signed URL is the next step.
- **Payments.** Billing reads the subscription and invoices and can schedule cancellation; plan changes go through Stripe Checkout and its webhook later.

## 5. Tests

`npm run e2e` runs the Playwright journeys against the Clerk development instance (`e2e/`: sign-up with email verification, onboarding, sign-out, sign-in, password reset, invite and accept, Viewer/Developer limits, cross-workspace refusal, member removal); test users use `+clerk_test` emails and are deleted afterwards. `npm test` runs 68 tests: unit tests for the defect workflow, execution status, pagination, error mapping, the route wrapper and Clerk mapping; integration tests (need `DATABASE_URL`) for tenant scoping, projects, the whole QA lifecycle (requirement → case → plan → run → execution → defect → regression → AI review → notifications, tasks, analytics) and the REST API (401/403/404/422, cross-organization access by known IDs, role checks, secret rejection, unsigned webhooks).

## 6. REST endpoints

| Method | Path | Service |
| --- | --- | --- |
| GET | `/api/v1/activity` | `activity.listActivity` |
| GET | `/api/v1/ai/conversations` | `ai.listConversations` |
| POST | `/api/v1/ai/conversations` | `ai.createConversation` |
| DELETE | `/api/v1/ai/conversations/:conversationId` | `ai.deleteConversation` |
| GET | `/api/v1/ai/conversations/:conversationId` | `ai.getConversation` |
| PATCH | `/api/v1/ai/conversations/:conversationId` | `ai.renameConversation` |
| POST | `/api/v1/ai/conversations/:conversationId/messages` | `ai.addMessage` |
| GET | `/api/v1/billing` | `billing.getBilling` |
| GET | `/api/v1/billing/invoices` | `billing.listInvoices` |
| PATCH | `/api/v1/billing/subscription` | `billing.setCancelAtPeriodEnd` |
| GET | `/api/v1/dashboard` | `analytics.getOrgDashboard` |
| GET | `/api/v1/executions/:executionId` | `testRuns.getExecution` |
| PATCH | `/api/v1/executions/:executionId` | `testRuns.recordExecution` |
| GET | `/api/v1/integrations` | `integrations.listIntegrations` |
| POST | `/api/v1/integrations` | `integrations.createIntegration` |
| DELETE | `/api/v1/integrations/:integrationId` | `integrations.deleteIntegration` |
| PATCH | `/api/v1/integrations/:integrationId` | `integrations.updateIntegration` |
| GET | `/api/v1/me` | `organization.getShellContext` |
| GET | `/api/v1/notifications` | `notifications.listNotifications` |
| POST | `/api/v1/notifications/read` | `notifications.markRead` ({ ids }) or `markAllRead` ({ all: true }) |
| GET | `/api/v1/notifications/unread-count` | `notifications.unreadCount` |
| GET | `/api/v1/organization` | `organization.getOrganization` |
| PATCH | `/api/v1/organization` | `organization.updateOrganization` |
| GET | `/api/v1/organization/members` | `organization.listMembers` |
| POST | `/api/v1/organization/members` | `organization.inviteMember` |
| DELETE | `/api/v1/organization/members/:membershipId` | `organization.removeMember` |
| PATCH | `/api/v1/organization/members/:membershipId` | `organization.updateMember` |
| GET | `/api/v1/projects` | `projects.listProjects` |
| POST | `/api/v1/projects` | `projects.createProject` |
| DELETE | `/api/v1/projects/:projectKey` | `projects.deleteProject` |
| GET | `/api/v1/projects/:projectKey` | `projects.getProject` |
| PATCH | `/api/v1/projects/:projectKey` | `projects.updateProject` |
| GET | `/api/v1/projects/:projectKey/ai/generations` | `ai.listGenerations` |
| POST | `/api/v1/projects/:projectKey/ai/generations` | `ai.requestGeneration` |
| GET | `/api/v1/projects/:projectKey/ai/generations/:generationId` | `ai.getGeneration` |
| PATCH | `/api/v1/projects/:projectKey/ai/generations/:generationId` | `ai.updateGeneration` |
| POST | `/api/v1/projects/:projectKey/ai/generations/:generationId/review` | `ai.reviewDrafts` |
| GET | `/api/v1/projects/:projectKey/analytics` | `analytics.getProjectAnalytics` |
| GET | `/api/v1/projects/:projectKey/defects` | `defects.listDefects` |
| POST | `/api/v1/projects/:projectKey/defects` | `defects.createDefect` |
| DELETE | `/api/v1/projects/:projectKey/defects/:key` | `defects.deleteDefect` |
| GET | `/api/v1/projects/:projectKey/defects/:key` | `defects.getDefect` |
| PATCH | `/api/v1/projects/:projectKey/defects/:key` | `defects.updateDefect` |
| POST | `/api/v1/projects/:projectKey/defects/:key/attachments` | `defects.addAttachment` |
| DELETE | `/api/v1/projects/:projectKey/defects/:key/attachments/:attachmentId` | `defects.deleteAttachment` |
| POST | `/api/v1/projects/:projectKey/defects/:key/comments` | `defects.addComment` |
| DELETE | `/api/v1/projects/:projectKey/defects/:key/comments/:commentId` | `defects.deleteComment` |
| POST | `/api/v1/projects/:projectKey/members` | `projects.setProjectMember` |
| DELETE | `/api/v1/projects/:projectKey/members/:userId` | `projects.removeProjectMember` |
| PATCH | `/api/v1/projects/:projectKey/members/:userId` | `projects.setProjectMember` |
| GET | `/api/v1/projects/:projectKey/regression-suites` | `regression.listSuites` |
| POST | `/api/v1/projects/:projectKey/regression-suites` | `regression.createSuite` |
| DELETE | `/api/v1/projects/:projectKey/regression-suites/:suiteId` | `regression.deleteSuite` |
| GET | `/api/v1/projects/:projectKey/regression-suites/:suiteId` | `regression.getSuite` |
| PATCH | `/api/v1/projects/:projectKey/regression-suites/:suiteId` | `regression.updateSuite` |
| DELETE | `/api/v1/projects/:projectKey/regression-suites/:suiteId/cases` | `regression.removeSuiteCases` |
| POST | `/api/v1/projects/:projectKey/regression-suites/:suiteId/cases` | `regression.addSuiteCases` |
| POST | `/api/v1/projects/:projectKey/regression-suites/:suiteId/refresh` | `regression.refreshSuite` |
| GET | `/api/v1/projects/:projectKey/requirements` | `requirements.listRequirements` |
| POST | `/api/v1/projects/:projectKey/requirements` | `requirements.createRequirement` |
| DELETE | `/api/v1/projects/:projectKey/requirements/:key` | `requirements.deleteRequirement` |
| GET | `/api/v1/projects/:projectKey/requirements/:key` | `requirements.getRequirement` |
| PATCH | `/api/v1/projects/:projectKey/requirements/:key` | `requirements.updateRequirement` |
| DELETE | `/api/v1/projects/:projectKey/requirements/:key/test-cases` | `requirements.linkTestCases` |
| POST | `/api/v1/projects/:projectKey/requirements/:key/test-cases` | `requirements.linkTestCases` |
| GET | `/api/v1/projects/:projectKey/runs` | `testRuns.listTestRuns` |
| POST | `/api/v1/projects/:projectKey/runs` | `testRuns.createTestRun` |
| PUT | `/api/v1/projects/:projectKey/star` | `projects.starProject` |
| GET | `/api/v1/projects/:projectKey/test-cases` | `testCases.listTestCases` |
| POST | `/api/v1/projects/:projectKey/test-cases` | `testCases.createTestCase` |
| DELETE | `/api/v1/projects/:projectKey/test-cases/:key` | `testCases.deleteTestCase` |
| GET | `/api/v1/projects/:projectKey/test-cases/:key` | `testCases.getTestCase` |
| PATCH | `/api/v1/projects/:projectKey/test-cases/:key` | `testCases.updateTestCase` |
| GET | `/api/v1/projects/:projectKey/test-plans` | `testPlans.listTestPlans` |
| POST | `/api/v1/projects/:projectKey/test-plans` | `testPlans.createTestPlan` |
| DELETE | `/api/v1/projects/:projectKey/test-plans/:key` | `testPlans.deleteTestPlan` |
| GET | `/api/v1/projects/:projectKey/test-plans/:key` | `testPlans.getTestPlan` |
| PATCH | `/api/v1/projects/:projectKey/test-plans/:key` | `testPlans.updateTestPlan` |
| DELETE | `/api/v1/projects/:projectKey/test-plans/:key/cases` | `testPlans.removePlanCases` |
| POST | `/api/v1/projects/:projectKey/test-plans/:key/cases` | `testPlans.addPlanCases` |
| DELETE | `/api/v1/runs/:runId` | `testRuns.deleteTestRun` |
| GET | `/api/v1/runs/:runId` | `testRuns.getTestRun` |
| PATCH | `/api/v1/runs/:runId` | `testRuns.updateTestRun` |
| POST | `/api/v1/runs/:runId/assign` | `testRuns.assignExecutions` |
| GET | `/api/v1/tasks` | `tasks.getMyTasks` |

85 operations.

## 7. Known gaps (not built yet)

Found while wiring the frontend. None of these exist in the API today:

- AI worker that runs the Claude call (the studio polls until `completeGeneration` runs); PR/diff input for AI regression selection; deleting AI generations.
- Notifications: delete, mark unread, preferences.
- Project settings switches; assigning projects on invite and resending invites.
- Defect attachment upload (bytes to storage); test case import; single-case ad-hoc runs; a flaky-case list.
- Stored execution reports and report schedules.
- Integration OAuth flows and webhook test-send.
- Billing portal and plan changes (Stripe); workspace delete and ownership transfer.
- `getMyTasks` links use `/projects/:key/...` paths; the frontend remaps them to its own routes.
