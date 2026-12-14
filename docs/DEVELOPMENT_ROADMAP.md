# BugSense — Development Roadmap

Status: Draft v0.1 for approval · Date: 2026-12-14

Durations assume one full-stack developer working with Claude, so treat them as relative sizes, not commitments. Each phase ends with a demo and passing CI (unit, integration, E2E for that phase's journeys).

## Gate 0 — Architecture approval (now)
- Review the six docs in `docs/`.
- Decided: auth provider = Clerk. To decide: hosting (Vercel + managed Postgres recommended), job runner (Inngest recommended).
- **No implementation starts before approval.**

## Phase 0 — Foundation (≈1 week)
Goal: an empty but production-shaped app.
- `git init`, private GitHub repo, branch protection, PR template, Conventional Commits.
- Scaffold Next.js 16.5 (App Router, TS 6, Tailwind 4, ESLint), pnpm, `src/` layout from `SYSTEM_ARCHITECTURE.md` §9.
- shadcn/ui init, theme tokens, app shell layout (sidebar, top bar), dark mode.
- Prisma 7.10 + `@prisma/adapter-pg`, `prisma.config.ts`, Docker Compose (Postgres, MinIO, Inngest dev).
- `env.ts` (Zod), `.env.example`, logging, Sentry.
- Vitest 5 + Testing Library, Playwright 1.66, GitHub Actions CI (typecheck, lint, unit, E2E smoke).
- Vercel project with preview deploys.
**Exit**: CI green, preview deploy shows the shell.

## Phase 1 — Identity, tenancy, projects (≈2 weeks) · J1, J2, J3
- Auth provider integration, sign-up/in, onboarding wizard, user/org webhook sync.
- Organization, Membership, Invitation; members page; org switcher.
- Tenant context + Prisma tenant extension; RLS migration; cross-tenant test suite.
- RBAC module (`permissions.ts`) + `can()` + tests.
- Projects: create (templates), settings, members, modules, environments, releases.
- Audit log, account settings, email templates.
**Exit**: a new user signs up, creates an org and project, invites a teammate; E2E for J1–J3; tenant-isolation tests pass.

## Phase 2 — Requirements, test cases, AI generation (≈3 weeks) · J4, J5
- Requirements CRUD, versions, acceptance criteria, CSV import, search vector.
- Attachments: R2 presigned uploads.
- Test case repository: folders, step editor, versions, tags, import/export.
- TraceLink + coverage on requirement detail.
- AI foundation: `lib/ai` client (Opus 5.5, structured outputs, fallbacks), prompt versioning, `AiUsage` metering, org budgets.
- AI generation: streaming single-requirement flow, Inngest batch flow, review queue, accept/edit/reject.
- AI requirement quality check.
- AI eval set (20–30 sample requirements) run on prompt changes.
**Exit**: paste a requirement → reviewed, linked test cases in under 2 minutes; E2E for J4–J5.

## Phase 3 — Planning and execution (≈2–3 weeks) · J6, J7
- Test plans, cycles, scope picker (manual/query), version snapshotting, assignment.
- Test runner (keyboard-first), step results, attachments, retest queue.
- My work page, notifications (in-app + email).
**Exit**: a lead plans a cycle, testers execute it end to end; E2E for J6–J7.

## Phase 4 — Defects and regression (≈2–3 weeks) · J8, J9
- Defects CRUD, workflow with role-based transitions, triage board, comments with mentions.
- Log defect from failed step with AI draft.
- Duplicate detection v1 (Postgres FTS + trigram); embeddings decision.
- Regression suites (static, rule-based), CaseStats rollups, create cycle from suite, flaky detection.
**Exit**: failure → defect → fix → retest → verified loop works; regression cycle from suite; E2E for J8–J9.

## Phase 5 — Analytics and reporting (≈2 weeks) · J10
- MetricSnapshot daily rollups (Inngest cron).
- Project and org dashboards with drill-down, readiness score.
- Release report with AI risk narrative, PDF/CSV export, share links.
**Exit**: a stakeholder opens a shared release report; E2E for J10.

## Phase 6 — MVP hardening and launch (≈2 weeks)
- Security review (OWASP ASVS L2 checklist), rate limits, dependency audit, pen-test of tenancy.
- Performance pass (10k-item lists, indexes, caching), accessibility audit (WCAG 2.2 AA).
- Billing (Stripe) and plan limits; marketing site and pricing page.
- Backups/restore drill, runbooks, status page.
**Exit**: v1.0 launch.

## Phase 7 — v1.x growth features
- AI regression selection, automated result ingestion (JUnit / Playwright JSON) via public API.
- Integrations: Jira, GitHub Issues, Slack; webhooks; API keys.
- Custom fields, scheduled reports, TypeScript 7 upgrade, Prisma 8 once stable.
- Later: SSO/SAML, SCIM, data residency.

## Timeline summary

| Phase | Size | Cumulative |
|---|---|---|
| 0 Foundation | 1 wk | 1 wk |
| 1 Identity & projects | 2 wk | 3 wk |
| 2 Requirements, cases, AI | 3 wk | 6 wk |
| 3 Planning & execution | 2–3 wk | ~9 wk |
| 4 Defects & regression | 2–3 wk | ~12 wk |
| 5 Analytics | 2 wk | ~14 wk |
| 6 Hardening & launch | 2 wk | ~16 wk |

## Critical path and dependencies

`Phase 0 → 1 (tenancy + RBAC) → 2 (test cases exist) → 3 (runs need cases) → 4 (defects need runs) → 5 (analytics needs all data)`.

AI work starts in Phase 2 and continues in every later phase (defect drafts in 4, narratives in 5, regression selection in 7), all on the same `lib/ai` foundation.

## Definition of done (every feature)
- Server-side permission checks + unit tests.
- Tenant-scoped queries (extension enforced) + a cross-tenant test where new tables are added.
- Zod validation on every input.
- Loading, empty, and error states; keyboard accessible.
- Audit log entry for data-changing actions.
- E2E coverage for the journey it belongs to.
- Docs updated when the data model or permissions change.

## Decisions needed from you before Phase 0
1. Approve the architecture (or list changes).
2. ~~Auth~~: decided 2026-12-14, Clerk.
3. Hosting: Vercel + Neon/Supabase (recommended) or containers (then pg-boss instead of Inngest is an option).
4. Create a private GitHub repo for `C:\BugSense` (or let me initialize it during Phase 0).
