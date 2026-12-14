# BugSense — Page Inventory

Status: Draft v0.1 for approval · Date: 2026-12-14

Routes use Next.js App Router route groups. `[org]` is the org slug, `[project]` the project key (lowercase). Phase = roadmap phase where the page is built (see `DEVELOPMENT_ROADMAP.md`). Min role = lowest role that can open the page (see `USER_ROLES.md`).

## 1. Public and auth — `app/(marketing)`, `app/(auth)`

| Route | Page | Key components | Min role | Phase |
|---|---|---|---|---|
| `/` | Marketing home | Hero, feature sections, CTA | Public | 6 |
| `/pricing` | Pricing | Plan cards, FAQ | Public | 6 |
| `/sign-up` | Sign up | Auth provider form, social buttons | Public | 1 |
| `/sign-in` | Sign in | Auth form, MFA step | Public | 1 |
| `/forgot-password`, `/reset-password` | Password reset | Provider flows | Public | 1 |
| `/verify-email` | Email verification | Status, resend | Public | 1 |
| `/invite/[token]` | Accept invitation | Org info, accept/decline | Public → user | 1 |
| `/share/[token]` | Shared report (read-only) | Report view | Link holder | 5 |

## 2. Onboarding — `app/(app)/onboarding`

| Route | Page | Key components | Min role | Phase |
|---|---|---|---|---|
| `/onboarding` | Wizard: profile → org → project → AI quick win | Stepper, forms, sample-project option | Signed-in | 1 |
| `/select-org` | Org switcher / chooser | Org list, create org | Signed-in | 1 |

## 3. Organization — `app/(app)/[org]`

| Route | Page | Key components | Min role | Phase |
|---|---|---|---|---|
| `/[org]` | Org home | Project cards, recent activity, my work summary | Viewer | 1 |
| `/[org]/projects/new` | New project | Template picker, key field | Admin (or Member if allowed) | 1 |
| `/[org]/my-work` | My work (across projects) | Assigned runs, defects, reviews | Member | 3 |
| `/[org]/dashboard` | Org quality dashboard | KPI tiles, per-project table, trends | Viewer | 5 |
| `/[org]/notifications` | Notifications | List, mark read | Viewer | 3 |
| `/[org]/settings` | General settings | Name, slug, logo, defaults | Admin | 1 |
| `/[org]/settings/members` | Members | Table, invite dialog, role select | Admin | 1 |
| `/[org]/settings/ai` | AI settings & usage | Budget, usage chart, feature toggles | Admin | 2 |
| `/[org]/settings/audit-log` | Audit log | Filterable table | Admin | 1 |
| `/[org]/settings/integrations` | Integrations | Jira, GitHub, Slack cards | Admin | 7 |
| `/[org]/settings/api-keys` | API keys | Key list, create/revoke | Admin | 7 |
| `/[org]/settings/billing` | Billing | Plan, seats, invoices | Owner | 6 |
| `/account` | Personal profile, security, notification prefs | Provider profile UI, prefs form | Signed-in | 1 |

## 4. Project — `app/(app)/[org]/p/[project]`

| Route | Page | Key components | Min role | Phase |
|---|---|---|---|---|
| `/` | Project dashboard | Coverage, progress, pass rate, defects, readiness, onboarding checklist | Viewer | 1 (shell) / 5 (charts) |
| `/requirements` | Requirements list | Tree/table toggle, filters, bulk actions, import | Viewer | 2 |
| `/requirements/new` | New requirement | Rich text editor, criteria list, AI quality check | Product/QA | 2 |
| `/requirements/[key]` | Requirement detail | Tabs: Details, Coverage, Versions, Activity; Generate tests button | Viewer | 2 |
| `/requirements/import` | CSV import wizard | Upload, column mapping, preview | Product/Lead | 2 |
| `/ai/review` | AI review queue | Draft cards, accept/edit/reject, filters by job/requirement | QA | 2 |
| `/ai/jobs` | AI jobs | Job list, progress, errors | QA | 2 |
| `/test-cases` | Test case repository | Folder tree + virtualized table, filters, bulk edit | Viewer | 2 |
| `/test-cases/new` | New test case | Step editor (drag reorder), tags, links | QA | 2 |
| `/test-cases/[key]` | Test case detail | Steps, linked requirements, run history, versions diff | Viewer | 2 |
| `/test-cases/import` | Import/export | CSV mapping | QA | 2 |
| `/plans` | Test plans | Plan list with progress bars | Viewer | 3 |
| `/plans/new` | New plan | Release, dates, environments, scope picker | QA Lead | 3 |
| `/plans/[key]` | Plan detail | Cycles, scope, progress, assignment board | Viewer | 3 |
| `/plans/[key]/cycles/[cycleId]` | Cycle detail | Run table, filters by status/assignee, bulk assign | Viewer | 3 |
| `/runs/[runId]` | Test runner | Step list with pass/fail/blocked, actual result, attachments, timer, Log defect | QA (assigned) | 3 |
| `/defects` | Defect list | Table, saved filters | Viewer | 4 |
| `/defects/board` | Triage board | Kanban by status, drag to transition | Viewer (Lead to triage) | 4 |
| `/defects/new` | New defect | Form, AI draft, duplicate suggestions | Developer+ | 4 |
| `/defects/[key]` | Defect detail | Fields, workflow buttons, links, comments, history, attachments | Viewer | 4 |
| `/regression` | Regression suites | Suite list, stats | Viewer | 4 |
| `/regression/[suiteId]` | Suite builder | Static picker, rule editor, case stats, create cycle | QA Lead | 4 |
| `/regression/ai-select` | AI regression selection | Change input, ranked cases with rationale, approve | QA Lead | 7 |
| `/analytics` | Analytics | Coverage, execution trend, defect density/aging, tester throughput; drill-down | Viewer | 5 |
| `/reports` | Reports | Release report builder, AI narrative, export, share | Product/Lead | 5 |
| `/settings` | Project settings | General, members, modules, environments, releases, templates | QA Lead | 1–3 |

## 5. Shared UI elements (all app pages)

- App shell: sidebar (project nav), top bar (org switcher, project switcher, global search `⌘K`, notifications, user menu).
- Command palette (`⌘K`): jump to key (`PAY-D-7`), create actions.
- Entity drawer: open a requirement/case/defect in a side sheet from any list.
- Empty states with "Generate with AI" or "Import" CTAs.
- Toasts for background job progress.
- Error and not-found pages per route group; `403` page for permission denials.

## 6. API routes (non-page)

| Route | Purpose | Phase |
|---|---|---|
| `/api/webhooks/auth` | Clerk (or Better Auth) user/org sync | 1 |
| `/api/inngest` | Job runner endpoint | 2 |
| `/api/ai/generate/stream` | Streaming test case generation (SSE) | 2 |
| `/api/uploads/presign` | Presigned upload URL (or Server Action) | 2 |
| `/api/v1/*` | Public REST API (automation results, CRUD) | 7 |
| `/api/webhooks/{jira,github}` | Integration inbound | 7 |

Total MVP pages: about 45 screens (counting tabs as one).
