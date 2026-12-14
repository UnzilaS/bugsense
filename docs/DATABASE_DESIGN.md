# BugSense — Database Design

> **Superseded by [DATABASE.md](DATABASE.md)**, which documents the schema as built. This draft is kept for the reasoning behind it.

Status: Draft v0.1 for approval · Date: 2026-12-14 · PostgreSQL 17/18 · Prisma ORM 7.10.x

## 1. Principles

1. **Shared schema multi-tenancy**: every tenant table has `organizationId`; project-scoped tables also have `projectId`. Composite indexes start with `organizationId`.
2. **Immutable history where it matters**: test case and requirement content is versioned; runs reference the exact version executed.
3. **Human keys** per project (`PAY-R-12`, `PAY-TC-104`, `PAY-D-7`) from a `ProjectCounter` row updated in the same transaction.
4. **Soft delete** (`deletedAt`) for user-facing artifacts; hard delete only via org deletion job.
5. **Generic traceability** via one `TraceLink` table rather than many join tables, so coverage queries are uniform.
6. **Timestamps** `createdAt`, `updatedAt` (`timestamptz`), `createdById` on authored rows.
7. IDs: string UUIDv7 (time-ordered, index-friendly).
8. Enums as Postgres enums for fixed workflows; org-configurable values (custom fields) as rows.

## 2. Entity overview

```
Organization ─┬─ Membership ── User
              ├─ Invitation
              ├─ AuditLog, AiUsage, Notification
              └─ Project ─┬─ ProjectMember
                          ├─ Module (tree)
                          ├─ Environment, Release
                          ├─ Requirement ── RequirementVersion ── AcceptanceCriterion
                          ├─ TestFolder (tree) ── TestCase ── TestCaseVersion ── TestStep
                          ├─ AiJob ── AiDraftTestCase
                          ├─ TestPlan ── TestCycle ── TestRun ── StepResult
                          ├─ Defect ── DefectStatusHistory
                          ├─ RegressionSuite ── RegressionSuiteItem
                          ├─ MetricSnapshot, Report
                          └─ (shared) TraceLink, Attachment, Comment, Tag
```

## 3. Tables

Type notes: `id` = UUIDv7 string PK; `org` = `organizationId` FK; `proj` = `projectId` FK.

### 3.1 Identity and tenancy

**User** — mirror of the auth provider user.
`id, authProviderId (unique), email (unique), name, avatarUrl, jobRole, locale, timezone, createdAt, updatedAt, lastSeenAt`

**Organization**
`id, authProviderOrgId (unique, nullable), name, slug (unique), plan (enum: FREE, TEAM, BUSINESS, ENTERPRISE), aiMonthlyTokenBudget, settings (jsonb), createdAt, updatedAt, deletedAt`

**Membership**
`id, org, userId, role (enum OrgRole: OWNER, ADMIN, MEMBER, VIEWER), status (ACTIVE, SUSPENDED), createdAt`
Unique `(organizationId, userId)`.

**Invitation**
`id, org, email, role, projectIds (text[]), tokenHash, invitedById, expiresAt, acceptedAt, revokedAt`

**ApiKey** (v1.x) `id, org, name, hashedKey, prefix, scopes (text[]), lastUsedAt, createdById, revokedAt`

### 3.2 Projects

**Project**
`id, org, key (e.g. PAY), name, description, template, status (ACTIVE, ARCHIVED), settings (jsonb), createdById, timestamps`
Unique `(organizationId, key)`.

**ProjectMember**
`id, org, proj, userId, role (enum ProjectRole: QA_LEAD, QA_ENGINEER, DEVELOPER, PRODUCT, VIEWER)`
Unique `(projectId, userId)`.

**ProjectCounter** `projectId, entity (REQ, TC, DEF, PLAN), next int` — PK `(projectId, entity)`.

**Module** `id, org, proj, parentId, name, path (materialized, e.g. /checkout/payment), sortOrder`

**Environment** `id, org, proj, name (e.g. Staging), config (jsonb: browser, os, device, build)`

**Release** `id, org, proj, name, version, startDate, targetDate, status (PLANNED, IN_PROGRESS, RELEASED)`

### 3.3 Requirements

**Requirement**
`id, org, proj, key, number, type (EPIC, FEATURE, STORY, NFR), parentId, moduleId, title, status (DRAFT, IN_REVIEW, APPROVED, DEPRECATED), priority (P0–P3), currentVersionId, externalRef, searchVector (tsvector), createdById, timestamps, deletedAt`
Indexes: `(organizationId, projectId, status)`, GIN on `searchVector`, unique `(projectId, number)`.

**RequirementVersion**
`id, org, requirementId, version int, title, description (rich text JSON + plain text), changeNote, createdById, createdAt`

**AcceptanceCriterion**
`id, org, requirementVersionId, ordinal, text`

**RequirementQualityCheck** (AI) `id, org, requirementVersionId, score, findings (jsonb), aiUsageId, createdAt`

### 3.4 Test cases

**TestFolder** `id, org, proj, parentId, name, path, sortOrder`

**TestCase**
`id, org, proj, key, number, folderId, moduleId, title, priority, type (FUNCTIONAL, NEGATIVE, BOUNDARY, SECURITY, PERFORMANCE, ACCESSIBILITY, USABILITY), automationStatus (MANUAL, AUTOMATED, TO_AUTOMATE), isRegressionCandidate, status (DRAFT, READY, DEPRECATED), currentVersionId, source (MANUAL, AI, IMPORT), needsReview (bool, set when linked requirement changes), searchVector, createdById, timestamps, deletedAt`

**TestCaseVersion** (immutable)
`id, org, testCaseId, version int, title, preconditions, testData, estimatedMinutes, aiDraftId (nullable), createdById, createdAt`

**TestStep** `id, org, testCaseVersionId, ordinal, action, expectedResult`

**Tag** `id, org, proj, name, color` · **TestCaseTag** `testCaseId, tagId`

### 3.5 AI

**AiJob**
`id, org, proj, type (GENERATE_TESTS, QUALITY_CHECK, DUPLICATE_CHECK, REGRESSION_SELECT, REPORT_SUMMARY, DEFECT_DRAFT), status (PENDING, RUNNING, SUCCEEDED, FAILED, CANCELLED), input (jsonb), progress (jsonb), error, requestedById, startedAt, finishedAt, createdAt`

**AiDraftTestCase**
`id, org, proj, aiJobId, requirementId, requirementVersionId, coveredCriterionIds (text[]), payload (jsonb: title, preconditions, steps[], priority, type, rationale), status (PENDING, ACCEPTED, EDITED_ACCEPTED, REJECTED), rejectReason, reviewedById, reviewedAt, resultingTestCaseId`

**AiUsage**
`id, org, proj (nullable), feature, model, promptVersion, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, costMicroUsd, latencyMs, stopReason, aiJobId, userId, createdAt`
Index `(organizationId, createdAt)` for monthly budget checks.

### 3.6 Planning and execution

**TestPlan**
`id, org, proj, key, name, releaseId, objective, startDate, endDate, status (DRAFT, ACTIVE, COMPLETED, ARCHIVED), scopeQuery (jsonb, nullable), createdById, timestamps`

**TestCycle**
`id, org, proj, testPlanId, name, environmentId, buildVersion, status (NOT_STARTED, IN_PROGRESS, COMPLETED), regressionSuiteId (nullable), startedAt, completedAt`

**TestRun** (one case instance inside a cycle)
`id, org, proj, testCycleId, testCaseId, testCaseVersionId, assigneeId, status (UNTESTED, PASSED, FAILED, BLOCKED, SKIPPED, RETEST), actualResult, durationSec, executedById, executedAt, attempt int, source (MANUAL, AUTOMATION)`
Unique `(testCycleId, testCaseId, attempt)`. Index `(organizationId, assigneeId, status)` for "My work".

**StepResult** `id, org, testRunId, testStepId, status, actualResult, createdAt`

**AutomationImport** (v1.x) `id, org, proj, testCycleId, format (JUNIT, PLAYWRIGHT_JSON), fileAttachmentId, summary (jsonb), createdAt`

### 3.7 Defects

**Defect**
`id, org, proj, key, number, title, description, stepsToReproduce, expectedResult, actualResult, severity (BLOCKER, CRITICAL, MAJOR, MINOR, TRIVIAL), priority (P0–P3), status (NEW, TRIAGED, IN_PROGRESS, FIXED, READY_FOR_RETEST, VERIFIED, CLOSED, REOPENED, WONT_FIX, DUPLICATE), duplicateOfId, assigneeId, reporterId, environmentId, releaseId, foundInBuild, fixedInBuild, moduleId, aiDrafted bool, searchVector, timestamps, closedAt, deletedAt`

**DefectStatusHistory** `id, org, defectId, fromStatus, toStatus, changedById, note, createdAt`

**ExternalLink** (v1.x) `id, org, entityType, entityId, provider (JIRA, GITHUB), externalId, url, syncState (jsonb)`

### 3.8 Regression

**RegressionSuite** `id, org, proj, name, description, kind (STATIC, RULE_BASED, AI_SELECTED), rule (jsonb), createdById, timestamps`

**RegressionSuiteItem** `id, org, suiteId, testCaseId, reason, riskScore (float, AI), addedById`

**CaseStats** (rollup, refreshed by job) `testCaseId (PK), org, lastRunAt, lastStatus, runs30d, failures30d, flakyScore, linkedOpenDefects`

### 3.9 Shared / cross-cutting

**TraceLink**
`id, org, proj, sourceType, sourceId, targetType, targetId, linkType (COVERS, VERIFIES, FOUND_IN, CAUSED_BY, RELATES_TO, DUPLICATES), createdById, createdAt`
Entity types: REQUIREMENT, CRITERION, TEST_CASE, TEST_RUN, DEFECT.
Unique `(sourceType, sourceId, targetType, targetId, linkType)`; indexes on both `(sourceType, sourceId)` and `(targetType, targetId)`.

**Attachment** `id, org, proj, entityType, entityId, storageKey, fileName, mimeType, sizeBytes, checksum, uploadedById, createdAt, deletedAt`

**Comment** `id, org, proj, entityType, entityId, body (rich text JSON), mentions (text[]), authorId, timestamps, deletedAt`

**Notification** `id, org, userId, type, entityType, entityId, payload (jsonb), readAt, createdAt`
**NotificationPreference** `userId, org, type, inApp, email`

**AuditLog** (append-only) `id, org, actorId, actorType (USER, API_KEY, SYSTEM), action, entityType, entityId, metadata (jsonb), ip, userAgent, createdAt`. Index `(organizationId, createdAt desc)`.

**MetricSnapshot** `id, org, proj, releaseId (nullable), date, metrics (jsonb: coverage, passRate, executed, defectsBySeverity, readinessScore …)`. Unique `(projectId, releaseId, date)`.

**Report** / **ShareLink** `id, org, proj, type, params (jsonb), fileAttachmentId, tokenHash, expiresAt`

**CustomFieldDef** / **CustomFieldValue** (v1.x) `entityType, key, label, fieldType, options (jsonb)` / `entityId, defId, value (jsonb)`

## 4. Key queries and indexes

| Query | Supported by |
|---|---|
| Requirement coverage % | `TraceLink (targetType=REQUIREMENT, linkType=COVERS)` + latest `TestRun` per case (lateral join) |
| My assigned runs | `TestRun (organizationId, assigneeId, status)` |
| Cycle progress | `TestRun (testCycleId, status)` count group by |
| Defect aging by severity | `Defect (organizationId, projectId, status, severity, createdAt)` |
| Global search | GIN `searchVector` on Requirement, TestCase, Defect; trigram on `key`/`title` |
| AI budget check | `AiUsage (organizationId, createdAt)` sum for current month (cached) |

## 5. Tenancy enforcement

- Prisma client extension `forTenant(ctx)` adds `organizationId` to every query on tenant models and fails if missing.
- Phase 1 hardening: Postgres RLS policies `USING (organization_id = current_setting('app.org_id'))` on tenant tables; the app sets `app.org_id` with `SET LOCAL` per transaction. A separate migration role bypasses RLS.
- CI includes cross-tenant tests: create data in org A, assert every query as org B returns nothing.

## 6. Versioning rules

- Editing a test case creates a new `TestCaseVersion`; `TestCase.currentVersionId` moves forward.
- Creating a cycle snapshots `testCaseVersionId` on each `TestRun`; later edits do not change history.
- Editing a requirement creates a `RequirementVersion` and sets `needsReview = true` on cases linked via `COVERS`.

## 7. Migrations and data lifecycle

- Prisma Migrate; one migration per PR; reviewed SQL in PR.
- Raw SQL migrations for RLS policies, tsvector triggers, pgvector (later).
- Org deletion: background job hard-deletes rows and R2 objects after a 30-day grace period; export (JSON + files zip) available before.
- Seed script creates a demo org and a sample project for onboarding and E2E tests.
