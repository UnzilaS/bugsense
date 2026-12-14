# BugSense — System Architecture

Status: Draft v0.1 for approval · Date: 2026-12-14

Related: `PRODUCT_REQUIREMENTS.md` (what and why), `DATABASE_DESIGN.md` (entities), `USER_ROLES.md` (permissions), `PAGE_INVENTORY.md` (routes), `DEVELOPMENT_ROADMAP.md` (sequence).

## 1. Architecture at a glance

A **modular monolith** on Next.js App Router, one PostgreSQL database with shared-schema multi-tenancy, a background job runner for AI and heavy work, and object storage for files.

```
 Browser (React 19, shadcn/ui, Tailwind)
        │  RSC / Server Actions / Route Handlers
        ▼
 ┌──────────────────────── Next.js 16 app (Node runtime) ─────────────────────────┐
 │  app/ (routes, layouts)                                                         │
 │  modules/<domain>/  ── ui · actions · queries · services · schemas · policies   │
 │  core/  ── auth context · tenancy guard · RBAC · audit · events · errors        │
 │  lib/ai ── Claude client, prompts (versioned), output schemas, cost metering    │
 │  lib/storage ── S3-compatible client (R2), signed URLs                          │
 │  app/api/v1 ── public REST API + webhooks in (v1.x)                             │
 └───────────────┬──────────────────────┬────────────────────────┬────────────────┘
                 │ Prisma 7 (pg adapter) │ enqueue events          │ presigned PUT/GET
                 ▼                       ▼                         ▼
           PostgreSQL 17/18        Job runner (Inngest)      Cloudflare R2 (S3 API)
           (+ pgvector, FTS)       AI generation, imports,
                                   reports, notifications ──► Claude API (Opus 5.5)
                                                          ──► Email (Resend/Postmark)
```

Why a modular monolith: one team, one deployable, strong module boundaries in code; any module (AI workers, analytics) can be split out later because modules only talk through services and events.

## 2. Layering rules (inside each module)

| Layer | Folder | Rule |
|---|---|---|
| UI | `modules/x/ui` | Server Components by default; client components only for interactivity |
| Actions | `modules/x/actions.ts` | Server Actions: parse input with Zod → call service → `revalidatePath`. No Prisma here |
| Queries | `modules/x/queries.ts` | Read-only data loaders for RSC; always tenant-scoped |
| Services | `modules/x/service.ts` | Business logic, transactions, emits domain events, writes audit |
| Schemas | `modules/x/schemas.ts` | Zod 4 schemas shared by forms, actions, API, AI output |
| Policies | `modules/x/policy.ts` | `can(actor, action, resource)` checks; called by services |

Cross-module calls go through the other module's service, never its tables directly.

## 3. Multi-tenancy and security model

- **Shared schema**, every tenant row has `organizationId` (and `projectId` where relevant).
- A request-scoped **tenant context** (`userId`, `organizationId`, `role`, `projectRoles`) is built once from the auth session in `core/auth`.
- All DB access goes through `db.forTenant(ctx)`: a Prisma client extension that injects `organizationId` into every `where`/`create` and refuses queries on tenant models without it.
- **Defence in depth**: Postgres Row Level Security on tenant tables using `SET LOCAL app.org_id` inside a transaction (added in Phase 1 hardening; see risk R2).
- RBAC: org role + optional project role; permission matrix in `USER_ROLES.md`, enforced in services (not only in UI).
- Files: private bucket, keys prefixed `org/{orgId}/…`, short-lived presigned URLs, MIME/size validation, optional malware scan (v1.x).
- Secrets via environment/secret manager; no secrets in the client bundle (`server-only` imports).
- Audit log for auth, membership, role, delete, export, and AI-accept events.
- Rate limiting on auth, AI, and public API endpoints (Upstash Redis or Postgres-based token bucket).

## 4. Technology stack (versions verified 2026-12-14)

Versions were checked against the npm registry on 2026-12-14. Pin with `~` (patch updates) and use Renovate for upgrades.

| Concern | Choice | Version | Notes |
|---|---|---|---|
| Runtime | Node.js LTS | 24.x | Supported by Next 16, Prisma 7, Vitest 5. Node 26 LTS also fine |
| Framework | Next.js App Router | 16.5.x | Turbopack default; Server Actions; `proxy.ts` (was middleware) |
| UI runtime | React / React DOM | 19.3.x | React Compiler optional |
| Language | TypeScript | 6.0.x | TS 7.0 (native) works with Next via `tsc` CLI, but Next's flag is still experimental and typescript-eslint needs the JS API. Upgrade to 7 in a later phase |
| Styling | Tailwind CSS | 4.3.x | CSS-first config (`@theme`) |
| Components | shadcn/ui (CLI) | 4.24.x | Radix primitives, copied into `components/ui` |
| Forms / validation | react-hook-form + Zod | Zod 4.6.x | One schema for client + server |
| Client data | TanStack Query | 5.x | Only for interactive screens (runner, boards); RSC elsewhere |
| Tables | TanStack Table | 8.x | Large lists, virtualized |
| Charts | Recharts (via shadcn charts) | 3.x | Analytics |
| ORM | Prisma ORM + `@prisma/adapter-pg` | 7.10.x | **Not 8.0**: npm's `latest` tag currently points at `8.0.0-rc.43`, a release candidate. Pin `prisma@7.10.1` |
| Database | PostgreSQL | 17 or 18 (managed) | Neon, Supabase, RDS or Cloud SQL; `pgvector` for similarity, built-in full-text search |
| Auth | **Clerk** (decided 2026-12-14) | `@clerk/nextjs` 7.15.x | Built-in Organizations, invitations, roles, MFA, SSO later. See decision below |
| AI | Claude API, `@anthropic-ai/sdk` | 1.20.x | Model `claude-opus-5-5`, structured outputs, streaming |
| Jobs / workflows | Inngest | 4.x | Durable steps, retries, concurrency per org, works on serverless. Alternative: pg-boss 12 if self-hosting a worker |
| Object storage | Cloudflare R2 via `@aws-sdk/client-s3` | 3.x | S3-compatible, so AWS S3 is a config switch |
| Email | Resend (or Postmark) + React Email | — | Transactional only |
| Unit / integration tests | Vitest | 5.1.x | With Testing Library; Postgres via Testcontainers for integration |
| E2E tests | Playwright | 1.66.x | One spec per user journey |
| Lint / format | ESLint 10 + typescript-eslint, Prettier (or Biome) | — | |
| Observability | Sentry + OpenTelemetry, structured logs (pino) | — | AI cost metrics per org |
| Hosting | Vercel (app) + managed Postgres + R2 | — | Docker image kept buildable for portability |
| CI | GitHub Actions | — | typecheck, lint, unit, integration, E2E, Prisma migrate diff |
| Package manager | pnpm | 10.x | |

### Auth decision: Clerk vs Auth.js vs Better Auth

- **Auth.js (NextAuth) v5 is still a beta** (`5.0.0-beta.32`, stable line is v4). The project is now maintained by the Better Auth team, which recommends Better Auth for new projects. So Auth.js is not recommended for a new SaaS.
- **Clerk (chosen 2026-12-14)**: Organizations, invitations, org roles and permissions, MFA, and later SAML SSO are built in, which removes most of Phase 1's auth and team work. Costs scale with monthly active users. User and org data live in Clerk; we mirror `User`, `Organization`, `Membership` into Postgres through Clerk webhooks so foreign keys and analytics work.
- **Better Auth 1.7** (alternative): open source, self-hosted, tables in our Postgres via its Prisma adapter, organization plugin covers orgs, invites and roles. No per-user fee, more code and security responsibility on us.

The architecture keeps auth behind `core/auth` (`getTenantContext()`), so switching later touches one module.

## 5. AI architecture (Claude)

- **Client**: one server-only module `lib/ai/client.ts` wrapping `@anthropic-ai/sdk`; model `claude-opus-5-5` with adaptive thinking (always on for this model), `output_config.effort` set per task (e.g. `medium` for generation, `low` for classification), and server-side refusal fallbacks enabled.
- **Structured outputs**: every AI task defines a Zod schema converted to JSON Schema in `output_config.format`, so responses parse into typed objects (test cases, defect drafts, risk scores). Output is still validated before saving.
- **Prompts as code**: `lib/ai/prompts/<task>/v{n}.ts` with a version id stored on every AI artifact. Org/project context (glossary, product description) placed in a cached system prefix to use prompt caching.
- **Execution model**:
  - Interactive, single requirement → Route Handler streams cases to the UI (SSE).
  - Batch, import, regression selection, reports → Inngest job; progress stored in `AiJob`, UI polls or subscribes.
- **Guardrails**: per-org monthly token budget and rate limit; prompt-injection hygiene (requirement text is wrapped as data, never instructions); PII warning on upload; no tools with side effects are given to the model.
- **Similarity** (duplicate defects, related cases): embeddings stored in `pgvector`. Anthropic has no embeddings API, so this needs a separate embeddings provider (e.g. Voyage AI) or Postgres full-text + trigram as a v1 fallback. Decision deferred to Phase 4.
- **Evaluation**: a fixed set of sample requirements with graded expected coverage, run in CI on prompt changes (offline, budgeted).
- **Cost metering**: `AiUsage` rows per call (input/output/cache tokens, model, org, feature) for quotas, billing and dashboards.

## 6. Application modules

Each module: purpose · features · user interactions · entities · dependencies · permissions. Permission names refer to `USER_ROLES.md`.

### 6.1 Identity & Access (`auth`)
- **Purpose**: who the user is and which org they are acting in.
- **Features**: sign up/in, social login, email verification, password reset, MFA, sessions, org switcher, profile.
- **Interactions**: sign-up form, onboarding wizard, profile settings, org switcher.
- **Entities**: `User`, `Session`* (Clerk-managed), `UserPreference`.
- **Dependencies**: Clerk, Email.
- **Permissions**: public for auth pages; self for profile.

### 6.2 Organizations & Members (`org`)
- **Purpose**: tenant boundary, membership, billing owner.
- **Features**: create org, invite, roles, remove, transfer ownership, org settings, API keys (v1.x), billing (v1.x).
- **Interactions**: settings pages, invite dialog, members table.
- **Entities**: `Organization`, `Membership`, `Invitation`, `ApiKey`, `Subscription`.
- **Dependencies**: auth, audit, notifications.
- **Permissions**: `org:manage_members`, `org:manage_settings`, `org:manage_billing` (Owner/Admin).

### 6.3 Projects (`project`)
- **Purpose**: workspace for one product; owns all QA artifacts.
- **Features**: create/archive, key, templates, modules tree, environments, releases/milestones, project members, custom fields (v1.x).
- **Interactions**: project list, create wizard, project settings.
- **Entities**: `Project`, `ProjectMember`, `Module`, `Environment`, `Release`, `CustomFieldDef`.
- **Dependencies**: org, audit.
- **Permissions**: `project:create` (Admin+ or Lead if allowed), `project:manage`, `project:view`.

### 6.4 Requirements (`requirement`)
- **Purpose**: source of truth for what must be tested.
- **Features**: CRUD, acceptance criteria, versioning, hierarchy (epic → feature → story), CSV import, AI quality check, coverage view, change flags on linked tests.
- **Interactions**: list/tree, editor, detail with coverage tab, import wizard.
- **Entities**: `Requirement`, `RequirementVersion`, `AcceptanceCriterion`, `Attachment`, `TraceLink`.
- **Dependencies**: project, storage, ai, search.
- **Permissions**: `requirement:view`, `requirement:edit` (PM/BA, Lead, QA), `requirement:delete` (Lead+).

### 6.5 AI Test Generation (`ai-generation`)
- **Purpose**: turn requirements into reviewed test cases.
- **Features**: generate (single/batch), options (depth, types), streaming, review queue, accept/edit/reject, feedback, duplicate-case flag, quotas.
- **Interactions**: generate dialog, live stream panel, review queue page.
- **Entities**: `AiJob`, `AiDraftTestCase`, `AiUsage`, `PromptVersion` (code-defined, id stored).
- **Dependencies**: requirement, test-case, ai, jobs.
- **Permissions**: `ai:generate` (QA, Lead), `ai:review` (QA, Lead).

### 6.6 Test Case Repository (`test-case`)
- **Purpose**: reusable, versioned test cases.
- **Features**: CRUD, folders/suites, steps editor, tags, priority/type, automation status, versioning, clone, bulk edit, import/export, links to requirements.
- **Interactions**: folder tree + table, case editor with step list (drag reorder), version diff.
- **Entities**: `TestCase`, `TestCaseVersion`, `TestStep`, `TestFolder`, `Tag`, `TraceLink`.
- **Dependencies**: project, requirement, storage.
- **Permissions**: `testcase:view`, `testcase:edit` (QA, Lead), `testcase:delete` (Lead+).

### 6.7 Test Planning (`test-plan`)
- **Purpose**: decide what to test for a release and who tests it.
- **Features**: plans, scope selection (manual/query/suite), cycles per environment/config, assignment, snapshot of case versions, progress.
- **Interactions**: plan editor, scope picker, assignment board.
- **Entities**: `TestPlan`, `TestCycle`, `TestRun` (case instance in a cycle), `Release`, `Environment`.
- **Dependencies**: test-case, regression, project.
- **Permissions**: `plan:manage` (Lead+), `plan:view`.

### 6.8 Test Execution (`execution`)
- **Purpose**: record what happened when tests ran.
- **Features**: runner UI, step results, attachments, timer, retest queue, log defect from failure with AI draft, automated result ingestion (v1.x, JUnit/Playwright JSON).
- **Interactions**: "My work" list, runner (keyboard-first), result history per case.
- **Entities**: `TestRun`, `StepResult`, `RunAttachment`, `AutomationImport` (v1.x).
- **Dependencies**: test-plan, defect, storage, ai.
- **Permissions**: `execution:execute` (QA, Lead; assigned runs), `execution:edit_any` (Lead+).

### 6.9 Defect Management (`defect`)
- **Purpose**: track problems to resolution.
- **Features**: CRUD, workflow, severity/priority, Kanban triage, comments with mentions, attachments, links, duplicate detection (AI), external sync (v1.x).
- **Interactions**: defect list, board, detail, create from runner.
- **Entities**: `Defect`, `DefectStatusHistory`, `Comment`, `Attachment`, `TraceLink`, `ExternalLink`.
- **Dependencies**: execution, ai, notifications, integrations.
- **Permissions**: `defect:create` (QA, Dev, Lead), `defect:triage` (Lead+), `defect:update_status` (assignee, Lead+).

### 6.10 Regression Management (`regression`)
- **Purpose**: keep the right regression suite and run it cheaply.
- **Features**: static and rule-based suites, candidate flags, create cycle from suite, flaky/failure stats, AI risk-based selection (v1.x).
- **Interactions**: suite builder, rule editor, AI selection review.
- **Entities**: `RegressionSuite`, `RegressionSuiteItem`, `RegressionRule` (JSON), `CaseStats` (materialized).
- **Dependencies**: test-case, test-plan, execution, ai, analytics.
- **Permissions**: `regression:manage` (Lead+), `regression:view`.

### 6.11 Quality Analytics (`analytics`)
- **Purpose**: release readiness and trends.
- **Features**: dashboards, drill-down, release report with AI narrative, exports, scheduled email reports (v1.x).
- **Interactions**: dashboards with filters, report builder, share link.
- **Entities**: reads everything; writes `MetricSnapshot` (daily rollups), `Report`, `ShareLink`.
- **Dependencies**: all domain modules, ai, jobs.
- **Permissions**: `analytics:view` (all members incl. Viewer), `report:share` (Lead+).

### 6.12 Platform services (cross-cutting)
- **Notifications**: in-app + email; `Notification`, `NotificationPreference`.
- **Audit**: `AuditLog` append-only.
- **Search**: Postgres FTS (`tsvector`) on requirements, cases, defects; key lookup.
- **Files**: `Attachment` + R2.
- **Integrations (v1.x)**: Jira, GitHub, Slack, webhooks; `Integration`, `WebhookEndpoint`.
- **Jobs**: Inngest functions per module.

### Module dependency order
`auth → org → project → requirement → test-case → ai-generation → test-plan → execution → defect → regression → analytics` (platform services available from the start).

## 7. Key flows (technical)

**AI generation (batch)**: action validates and checks quota → creates `AiJob(pending)` → emits `ai/generate.requested` → Inngest function, one step per requirement (concurrency limited per org) → Claude call with structured output → `AiDraftTestCase` rows → progress updates → notification. Accept action creates `TestCase` + `TestCaseVersion` + `TraceLink` in one transaction.

**Execution save**: optimistic UI → Server Action upserts `StepResult`, recomputes `TestRun.status` → emits `execution/result.recorded` → analytics rollup job (debounced).

**File upload**: client asks action for presigned PUT (validates type/size/permission) → browser uploads directly to R2 → action confirms and creates `Attachment`.

## 8. Deployment and environments

- Environments: `local` (Docker Compose Postgres + MinIO + Inngest dev server), `preview` (per-PR Vercel deploy + Neon branch DB), `staging`, `production`.
- Migrations: `prisma migrate deploy` in CI before deploy; expand/contract for breaking changes.
- Backups: provider PITR; restore drill each quarter.
- Feature flags: simple DB/env-based flags for AI features.

## 9. Project conventions (set on day one)

- Strict TypeScript, path aliases `@/`.
- `src/` layout: `app/`, `modules/`, `core/`, `lib/`, `components/ui/`, `tests/`.
- Conventional Commits, PR template, required CI checks.
- `.env.example` documented; env parsed with Zod at boot (`env.ts`).
- IDs: `cuid2`/UUIDv7 strings; human keys (`PAY-TC-104`) via per-project counters.
- All timestamps UTC `timestamptz`.

## 10. Technical risks

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| R1 | AI output quality varies (missed edge cases, hallucinated behaviour) | Trust, adoption | Human review queue; structured outputs; criterion-to-case mapping; eval set in CI; feedback capture |
| R2 | Tenant data leak through a missed `organizationId` filter | Critical, security | Prisma tenant extension that rejects unscoped queries; RLS as second layer; cross-tenant tests in CI |
| R3 | AI cost overrun | Margin | Per-org budgets, prompt caching, effort tuning per task, batch jobs, usage dashboards |
| R4 | Long AI calls exceed serverless timeouts | Failed generations | Streaming for interactive; Inngest durable steps for batch |
| R5 | Auth vendor lock-in (Clerk) | Migration cost | `core/auth` abstraction; mirror users/orgs in Postgres |
| R6 | Fast-moving stack (Next 16.x, Prisma 7→8, TS 6→7) | Upgrade churn | Pin versions, Renovate, upgrade windows each phase; avoid RCs (Prisma 8) |
| R7 | Analytics queries slow at scale | UX | Daily `MetricSnapshot` rollups, indexes, read replica later |
| R8 | Test case versioning complexity (runs must reference the version executed) | Data integrity | Immutable `TestCaseVersion`; runs point to version id |
| R9 | Prompt injection through requirement/defect text | Bad output | Treat content as data; no side-effecting tools; output validation |
| R10 | File uploads (malware, large files) | Security, cost | Presigned URLs with size caps, type allowlist, scan in v1.x |
| R11 | Similarity search needs an embeddings provider | Scope | Start with Postgres FTS + trigram; add embeddings in Phase 4 |
| R12 | Single-team scope creep | Delay | Strict MVP scope; integrations and AI regression in v1.x |

## 11. Implementation dependencies

External accounts/keys needed before each phase:

| Needed | Phase | Owner |
|---|---|---|
| GitHub repo + Actions | 0 | You |
| Managed Postgres (Neon/Supabase) | 0 | You |
| Clerk application | 1 | You |
| Vercel project | 0 | You |
| Anthropic API key (Console) | 2 | You |
| Cloudflare R2 bucket + keys | 2 | You |
| Inngest account | 2 | You |
| Resend/Postmark + verified domain | 1 | You |
| Sentry project | 0 | You |
| Embeddings provider (optional) | 4 | You |
