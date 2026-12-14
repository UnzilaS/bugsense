# BugSense — Product Requirements

Status: Draft v0.1 for approval · Owner: CTO / Principal Architect · Date: 2026-12-14

## 0. Step 1 findings: existing project

The project folder `C:\BugSense` was inspected on 2026-12-14 and is **empty**: no files, no hidden config, no `package.json`, no git repository. No GitHub repository is connected to the project either. So:

- Framework and installed dependencies: none yet. This is a greenfield build.
- Reusable code: none.
- Configuration problems: none to fix. The risk is the opposite: every convention must be set from day one (see `SYSTEM_ARCHITECTURE.md` §9).
- Nothing will be overwritten. The only files added so far are these six docs in `C:\BugSense\docs\`.
- Recommendation: run `git init` in `C:\BugSense` and push to a private GitHub repository before scaffolding, so CI and code review work from the first commit.

## 1. Vision

BugSense is a multi-tenant SaaS that manages the whole QA lifecycle and uses AI to remove the slow, repetitive parts of it:

Requirements → Test Cases → Test Plans → Test Execution → Defect Management → Regression Testing → Quality Analytics

Every artifact is linked, so a team can answer "is this release safe to ship, and why?" from traceable evidence: which requirements are covered, which tests ran, what failed, which defects are open, and how risk has changed.

## 2. Target users

| Persona | Needs |
|---|---|
| QA Lead / Test Manager | Plan releases, assign work, track coverage and readiness, report to stakeholders |
| QA Engineer / Tester | Write and execute test cases fast, log defects with evidence |
| Developer | Receive clear, reproducible defects; see what to retest |
| Product Manager / BA | Write requirements, see coverage and release quality |
| Engineering Manager / Exec | Quality trends, release risk, team throughput |
| Org Admin | Members, roles, billing, integrations, security |

## 3. Problems we solve

1. Writing test cases from requirements is slow and inconsistent.
2. Traceability (requirement ↔ test ↔ run ↔ defect) lives in spreadsheets and breaks.
3. Regression suites grow without anyone knowing which tests matter for a change.
4. Defect reports lack reproduction steps and evidence, and duplicates pile up.
5. Release readiness is a gut call rather than a metric.

## 4. Differentiators (AI)

| AI capability | Input | Output | Human control |
|---|---|---|---|
| Test case generation | Requirement text + acceptance criteria + attachments | Draft test cases (steps, expected results, priority, type, edge/negative cases) | Review queue: accept, edit, reject per case |
| Requirement quality check | Requirement | Ambiguities, missing acceptance criteria, testability score | Suggestions only |
| Coverage gap analysis | Requirements + linked tests | Uncovered criteria, suggested extra cases | Suggestions only |
| Defect drafting | Failed step + notes + screenshot | Title, repro steps, expected vs actual, severity suggestion | Tester edits before submit |
| Duplicate defect detection | New defect | Likely duplicates with similarity reason | Tester decides |
| Regression selection | Changed requirements/modules + history | Ranked regression suite with rationale | Lead approves suite |
| Quality insights | Analytics data | Plain-language release risk summary | Read-only |

All AI output is a draft until a human accepts it; every AI artifact records model, prompt version, and who accepted it.

## 5. Scope

### MVP (v1.0)
Auth, organizations, members and roles, projects, requirements, AI test case generation with review, test case repository, test plans and cycles, manual test execution, defects with evidence, basic regression suites, dashboards, audit log, file attachments, CSV import/export.

### v1.x
AI duplicate detection, AI regression selection, requirement quality checks, Jira/GitHub/Slack integrations, automated test result ingestion (JUnit XML / Playwright JSON via API), custom fields, scheduled reports, billing.

### Later
SSO/SAML and SCIM, public API + webhooks, CI plugins, on-prem/data residency, custom workflows.

### Out of scope for v1
Running automated tests on BugSense infrastructure; mobile apps; real-time co-editing.

## 6. Functional requirements (MVP)

IDs are referenced by the roadmap.

- **FR-AUTH** Sign up (email + Google/GitHub), verify email, sign in, reset password, MFA optional, sessions.
- **FR-ORG** Create org, invite by email, assign roles, remove members, switch orgs, org settings.
- **FR-PRJ** Create/archive projects, project key (e.g. `PAY`), project members and project roles, modules/components tree.
- **FR-REQ** CRUD requirements with key (`PAY-R-12`), type (story/feature/epic), acceptance criteria list, priority, status, module, attachments, version history, CSV import.
- **FR-AI-GEN** Generate test cases from one or many requirements; choose coverage depth (smoke/standard/thorough) and case types (positive/negative/boundary); stream progress; review queue; accepted cases link to the requirement and source criteria.
- **FR-TC** CRUD test cases (title, preconditions, ordered steps with expected results, priority, type, automation status, tags, module), folders/suites, versioning, clone, bulk edit, CSV import/export.
- **FR-PLAN** Test plans per release/milestone, scope by query or manual selection, test cycles (runs) under a plan, assign testers, environments/configurations (browser, OS, build).
- **FR-EXEC** Execute a run: step-by-step pass/fail/blocked/skipped, actual result, attachments (screenshots, logs), timer, retest; create defect from a failed step with context prefilled.
- **FR-DEF** CRUD defects with key, severity, priority, status workflow (New → Triaged → In Progress → Fixed → Ready for Retest → Verified → Closed; Reopened; Won't Fix; Duplicate), assignee, environment, linked runs/cases/requirements, comments, attachments.
- **FR-REG** Regression suites (static or rule-based), mark cases as regression candidates, create regression cycle from suite, flaky/failing history per case.
- **FR-ANL** Dashboards: requirement coverage, execution progress, pass rate trend, defect density/aging/by severity, release readiness score, tester throughput; filter by project/release/date; export CSV/PDF.
- **FR-AUD** Audit log of security-relevant and data-changing actions.
- **FR-NOTIF** In-app + email notifications (assignment, mentions, status changes), per-user preferences.
- **FR-SEARCH** Global search across requirements, cases, defects by key and text.

## 7. Non-functional requirements

| Area | Target |
|---|---|
| Security | Tenant isolation enforced in the data layer; OWASP ASVS L2; encrypted at rest/in transit; signed URLs for files; secrets in env/secret manager |
| Performance | p95 page TTFB < 500 ms for lists up to 10k items (paginated); execution step save < 200 ms |
| AI latency | First generated case streamed < 10 s; batch of 20 requirements completes in background with progress |
| Availability | 99.9% monthly for v1 SaaS |
| Scale (v1 design point) | 1k orgs, 50k users, 10M test results |
| Accessibility | WCAG 2.2 AA |
| Privacy | GDPR-ready: data export and deletion per org; AI data not used for training (Anthropic API default) |
| Observability | Structured logs, traces, error tracking, AI cost per org |
| Testing | Unit + integration (Vitest), E2E for each critical journey (Playwright), CI gate |

## 8. User journeys

Each journey lists the happy path, then key edge cases.

### J1. Registration and onboarding
1. Visitor lands on marketing page → **Sign up** (email or Google/GitHub).
2. Verifies email (email path) → lands on onboarding wizard.
3. Wizard step 1: name, job role (QA lead, tester, dev, PM) — used to tailor defaults.
4. Step 2: create organization (J2) or accept a pending invite.
5. Step 3: create first project (J3) or load a **sample project** with demo data.
6. Step 4: optional "paste a requirement and watch AI write tests" quick win.
7. Lands on project dashboard with an onboarding checklist (invite team, add requirements, run first cycle).
Edge: invited users skip org creation; expired invite shows request-new-invite; abandoned wizard resumes.

### J2. Organization creation
1. Enter org name → slug auto-generated (editable, unique).
2. Creator becomes **Owner**.
3. Invite teammates by email with a role (bulk paste supported).
4. Invitees receive email → sign up/sign in → join org with assigned role.
Edge: user in multiple orgs uses the org switcher; Owner cannot leave without transferring ownership.

### J3. Project creation
1. From org home → **New project**: name, key (`PAY`), description, template (Web app, Mobile, API, Blank).
2. Template seeds modules, default environments, priorities, and custom field presets.
3. Add project members (from org) with project roles.
4. Optionally import requirements/test cases via CSV.
Edge: key uniqueness per org; archived projects are read-only.

### J4. Requirement management
1. Requirements list (tree by module or flat table) → **New requirement**.
2. Enter title, description (rich text), acceptance criteria (one per line), priority, module, attachments.
3. Optional **AI quality check** flags ambiguity and missing criteria.
4. Save → requirement gets key `PAY-R-12`, status Draft → Approved.
5. Detail page shows coverage: linked test cases, last run results, open defects.
6. Edits create a new version; linked test cases are flagged "requirement changed — review".

### J5. AI test case generation
1. From a requirement (or multi-select in list) → **Generate test cases**.
2. Choose depth (Smoke / Standard / Thorough), types (positive, negative, boundary, security, accessibility), target folder.
3. Job starts; UI streams cases as they arrive. Large batches run in background with a progress toast.
4. **Review queue**: each draft shows steps, expected results, which acceptance criterion it covers, and a confidence note.
5. Reviewer accepts / edits-then-accepts / rejects (with optional reason, used to improve prompts).
6. Accepted cases are created as versioned test cases linked to the requirement and criteria; coverage updates.
Edge: generation fails or is refused → clear error and retry; org AI quota reached → message to admin; duplicate of an existing case → flagged.

### J6. Test planning
1. **New test plan**: name, release/milestone, dates, objective, environments/configurations.
2. Add scope: pick cases by folder, tag, requirement, priority, or a saved query; or start from a regression suite.
3. Create one or more **test cycles** (runs) — e.g. per environment — which snapshot the case versions.
4. Assign cases to testers (manual or round-robin).
5. Plan page shows progress, blockers, and readiness.

### J7. Test execution
1. Tester opens **My work** → assigned cycle → runner view.
2. For each case: read preconditions, mark each step Pass/Fail/Blocked, record actual result, attach screenshot/log.
3. On a failed step → **Log defect**: AI drafts title and repro steps from the case, step, and notes; tester edits and submits. Defect auto-links to run, case, requirement.
4. Case result rolls up (any step failed → Failed). Keyboard shortcuts for speed.
5. Retest: when a defect moves to Ready for Retest, the linked case appears in the tester's retest list.

### J8. Defect reporting and management
1. Defect created from execution (J7) or standalone.
2. AI duplicate check suggests similar open defects; tester can mark duplicate.
3. Triage board (Kanban by status) → lead sets severity/priority, assigns developer.
4. Developer moves through workflow, comments, attaches fix info.
5. Ready for Retest → tester retests → Verified/Closed or Reopened.
6. Optional sync to Jira/GitHub Issues (v1.x).

### J9. Regression management
1. Lead marks cases as regression candidates or builds a suite with rules (e.g. priority = P1 AND module in [Checkout]).
2. Before a release, **Create regression cycle** from a suite.
3. (v1.x) **AI regression selection**: given changed requirements/modules, BugSense ranks cases by risk (coverage of changes, past failures, defect history) and proposes a trimmed suite with rationale; lead approves.
4. Cycle executes as in J7; flaky/consistently failing cases are highlighted.

### J10. Quality analytics
1. Project dashboard: coverage %, execution progress, pass rate, open defects by severity, release readiness score.
2. Drill down from any chart to the underlying list.
3. Release report: per plan summary with AI-written risk narrative; export PDF/CSV; share link with stakeholders (read-only role).
4. Org dashboard aggregates across projects for managers.

## 9. Success metrics

- Time from requirement to reviewed test cases (target: −70% vs manual).
- AI case acceptance rate (target > 60% accepted with or without edits).
- Weekly active testers per org; executions per tester per day.
- Defect reopen rate and duplicate rate trending down.
- Activation: % of new orgs that complete a test cycle in week 1.

## 10. Open product decisions

1. ~~Auth provider~~: decided 2026-12-14, **Clerk** (see `SYSTEM_ARCHITECTURE.md` §4).
2. Pricing model (per seat vs per seat + AI credits) — affects quota design, not v1 architecture.
3. Whether the free tier gets AI generation (and how many credits).
