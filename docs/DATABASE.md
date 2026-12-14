# BugSense database (as built)

This is the reference for the schema that ships in `prisma/schema.prisma` and
`prisma/migrations/`. It supersedes the draft in `DATABASE_DESIGN.md` where they differ
(the draft proposed a generic `TraceLink` table and test cycles; the build uses explicit
join tables and runs, listed below).

PostgreSQL 16+ · Prisma ORM 7.10 (`prisma-client` generator, `@prisma/adapter-pg`) · 32 models.

## 1. Conventions

| Rule | How it is done |
| --- | --- |
| IDs | `String @id @default(uuid(7))`: time-ordered UUIDs. |
| Timestamps | Every table has `createdAt` and (except pure join rows) `updatedAt`, all `timestamptz`. |
| Tenancy | Every tenant row carries `organizationId` (30 of 32 models; `User` is global and `Organization` is the root). |
| Tenant-safe FKs | Parents expose `@@unique([organizationId, id])`. Children point at them with a composite FK `(organizationId, parentId) → parent(organizationId, id)`, so Postgres itself refuses a row that links across organizations. |
| Human keys | Per project and type: `PAY-R-7`, `PAY-TC-12`, `PAY-TP-3`, `PAY-D-41`. `ProjectCounter` hands out the next number in the same transaction as the insert; `@@unique([projectId, key])` and `@@unique([projectId, number])` back it up. |
| Soft delete | `deletedAt` on Organization, Project, Requirement, TestCase, TestPlan, Defect, DefectComment, RegressionSuite, AIConversation. Services filter `deletedAt: null`. History tables (versions, executions, activity) are never soft-deleted. |
| Versioning | Content edits to a requirement or test case add a `RequirementVersion` / `TestCaseVersion` row and bump `currentVersion`. Executions store `testCaseVersionId`, so a run always shows the steps that were actually executed. |
| Secrets | Never stored. `Integration.credentialsRef` names a secret in the platform's secret manager; the API rejects config keys that look like tokens or passwords. |
| Money and tokens | `Invoice.*Cents` as integers, `AIUsage.costMicroUsd` as `BigInt` (millionths of a dollar). |

## 2. Entity map

```
User (global) ─┬─ OrganizationMembership ─── Organization (tenant root)
               └─ ProjectMembership, ProjectStar, Notification
Organization ─┬─ Subscription ── Invoice
              ├─ Integration, ActivityLog, Notification, AIUsage
              └─ Project ─┬─ ProjectMembership, ProjectStar, ProjectCounter
                          ├─ Requirement ── RequirementVersion
                          │       └── RequirementTestCase ──┐
                          ├─ TestCase ── TestCaseVersion ── TestStep
                          ├─ TestPlan ── TestPlanCase ── TestCase
                          ├─ RegressionSuite ── RegressionSuiteCase ── TestCase
                          ├─ TestRun (from a plan or a suite)
                          │     └── TestExecution (case + exact version) ── TestStepExecution
                          ├─ Defect ── DefectComment, DefectAttachment
                          │     (links: execution, test case, requirement, duplicateOf)
                          ├─ AIGeneration ── AIUsage
                          └─ AIConversation ── AIMessage
```

## 3. Tenant isolation, in three layers

1. **Session.** `requireActor()` resolves the signed-in user and one organization they are an ACTIVE member of. Every service receives a `ServiceContext { actor, db }`.
2. **Query scoping.** `ctx.db` is `forTenant(ctx)`: a Prisma client extension that adds `organizationId` to every where clause and every create/upsert/createMany on the 30 tenant models, and throws (reported as 404) if code tries to read or write another organization's id.
3. **Database constraints.** Composite foreign keys make cross-tenant links impossible even for raw SQL.

Postgres row-level security is the planned fourth layer (see the roadmap); the schema is ready for it because every tenant row has `organizationId`.

## 4. Indexes (beyond primary keys and FKs)

Every list screen has an index that starts with `organizationId` or `projectId` followed by the filter and sort columns it uses, for example:

- `Defect @@index([organizationId, projectId, status, severity])`, `@@index([organizationId, assigneeId, status])`
- `TestExecution @@unique([testRunId, testCaseId])`, `@@index([organizationId, assigneeId, status])`, `@@index([organizationId, testCaseId, executedAt])`
- `ActivityLog @@index([organizationId, createdAt(sort: Desc)])`, `@@index([organizationId, projectId, createdAt(sort: Desc)])`
- `Notification @@index([organizationId, userId, readAt, createdAt])`
- `AIUsage @@index([organizationId, createdAt])`

The full list per table is in section 7.

## 5. Unique constraints worth knowing

- `User.email`, `User.clerkUserId`, `Organization.slug`, `Organization.clerkOrgId`
- `OrganizationMembership (organizationId, userId)`, `ProjectMembership (projectId, userId)`
- `Project (organizationId, key)`; entity keys `(projectId, key)` and `(projectId, number)`
- `RequirementVersion (requirementId, version)`, `TestCaseVersion (testCaseId, version)`, `TestStep (testCaseVersionId, position)`
- `TestPlanCase (testPlanId, testCaseId)`, `RegressionSuiteCase (regressionSuiteId, testCaseId)`, `TestExecution (testRunId, testCaseId)`, `TestStepExecution (testExecutionId, testStepId)`
- `Integration (organizationId, provider, name)`, `Subscription.organizationId`, `Invoice.number`, Stripe ids

## 6. Migrations and seed

| Command | What it does |
| --- | --- |
| `npm run db:deploy` | Apply migrations (`prisma migrate deploy`). Use this in CI and production. |
| `npm run db:migrate` | Create a new migration while developing (`prisma migrate dev`). |
| `npm run db:seed` | Rebuild the demo data (`prisma/seed.ts`). Idempotent; refuses to run in production unless `ALLOW_DEMO_SEED=true`. |
| `npm run db:generate` | Regenerate the client into `src/generated/prisma` (also runs on `npm install`). |

Migrations: `20261214000000_init` (Phase 0 tables) and `20261214080000_domain_model` (the full model; replaces the Phase 0 `Membership`, `ProjectMember` and `AuditLog` tables).

The seed builds the **Acme Financial** organization from the frontend sample data: 10 people (Maya Chen is a QA Lead; Daniel Kim is the owner; Priya is invited; Tom is deactivated), projects PAY, MOB, ONB, API and ADM, 24 requirements with versions, 72 test cases with steps, 6 test plans, 45 runs with about 490 executions and step results, 28 defects with comments and an attachment, 6 regression suites with run history, AI conversations, generations and usage, notifications, activity, integrations, a subscription and invoices. It also creates a second organization, **Globex**, that Acme users must never see.

## 7. Table reference

Generated from `prisma/schema.prisma`. Foreign keys to `Organization` are on every tenant table and are not repeated.

### User

Columns: `id`, `clerkUserId`, `email`, `name`, `title`, `avatarUrl`, `timezone`, `lastSeenAt`, `createdAt`, `updatedAt`


### Organization

Columns: `id`, `clerkOrgId`, `name`, `slug`, `aiMonthlyTokenBudget`, `settings`, `createdAt`, `updatedAt`, `deletedAt`  
Soft delete: yes (`deletedAt`)


### OrganizationMembership

Columns: `id`, `organizationId`, `userId`, `role`, `status`, `invitedById`, `createdAt`, `updatedAt`

- FK (userId) → User(id), on delete Cascade
- `@@unique([organizationId, userId])`
- `@@index([userId])`

### Project

Columns: `id`, `organizationId`, `key`, `name`, `description`, `color`, `status`, `currentRelease`, `leadId`, `createdById`, `createdAt`, `updatedAt`, `deletedAt`  
Soft delete: yes (`deletedAt`)

- `@@unique([organizationId, id])`
- `@@unique([organizationId, key])`
- `@@index([organizationId, status])`

### ProjectMembership

Columns: `id`, `organizationId`, `projectId`, `userId`, `role`, `createdAt`, `updatedAt`

- FK (organizationId, projectId) → Project(organizationId, id), on delete Cascade
- FK (userId) → User(id), on delete Cascade
- `@@unique([projectId, userId])`
- `@@index([organizationId, userId])`

### ProjectStar

Columns: `organizationId`, `projectId`, `userId`, `createdAt`

- FK (organizationId, projectId) → Project(organizationId, id), on delete Cascade
- FK (userId) → User(id), on delete Cascade
- `@@id([projectId, userId])`
- `@@index([organizationId, userId])`

### ProjectCounter

Columns: `organizationId`, `projectId`, `entity`, `next`

- FK (organizationId, projectId) → Project(organizationId, id), on delete Cascade
- `@@id([projectId, entity])`

### Requirement

Columns: `id`, `organizationId`, `projectId`, `key`, `number`, `type`, `status`, `priority`, `module`, `parentId`, `ownerId`, `externalRef`, `aiQualityScore`, `currentVersion`, `title`, `createdById`, `createdAt`, `updatedAt`, `deletedAt`  
Soft delete: yes (`deletedAt`)

- FK (organizationId, projectId) → Project(organizationId, id), on delete Cascade
- FK (parentId) → Requirement(id), on delete SetNull
- `@@unique([organizationId, id])`
- `@@unique([projectId, number])`
- `@@unique([projectId, key])`
- `@@index([organizationId, projectId, status])`
- `@@index([organizationId, projectId, deletedAt])`

### RequirementVersion

Columns: `id`, `organizationId`, `requirementId`, `version`, `title`, `description`, `acceptanceCriteria`, `changeNote`, `createdById`, `createdAt`

- FK (organizationId, requirementId) → Requirement(organizationId, id), on delete Cascade
- `@@unique([requirementId, version])`
- `@@index([organizationId])`

### TestCase

Columns: `id`, `organizationId`, `projectId`, `key`, `number`, `title`, `type`, `priority`, `status`, `automation`, `source`, `module`, `folder`, `tags`, `ownerId`, `needsReview`, `isRegression`, `currentVersion`, `createdById`, `createdAt`, `updatedAt`, `deletedAt`  
Soft delete: yes (`deletedAt`)

- FK (organizationId, projectId) → Project(organizationId, id), on delete Cascade
- `@@unique([organizationId, id])`
- `@@unique([projectId, number])`
- `@@unique([projectId, key])`
- `@@index([organizationId, projectId, status])`
- `@@index([organizationId, projectId, deletedAt])`

### TestCaseVersion

Columns: `id`, `organizationId`, `testCaseId`, `version`, `title`, `preconditions`, `testData`, `estimatedMinutes`, `changeNote`, `aiGenerationId`, `createdById`, `createdAt`

- FK (organizationId, testCaseId) → TestCase(organizationId, id), on delete Cascade
- `@@unique([organizationId, id])`
- `@@unique([testCaseId, version])`

### TestStep

Columns: `id`, `organizationId`, `testCaseVersionId`, `position`, `action`, `expectedResult`, `testData`, `createdAt`, `updatedAt`

- FK (organizationId, testCaseVersionId) → TestCaseVersion(organizationId, id), on delete Cascade
- `@@unique([organizationId, id])`
- `@@unique([testCaseVersionId, position])`

### RequirementTestCase

Columns: `organizationId`, `requirementId`, `testCaseId`, `createdAt`

- FK (organizationId, requirementId) → Requirement(organizationId, id), on delete Cascade
- FK (organizationId, testCaseId) → TestCase(organizationId, id), on delete Cascade
- `@@id([requirementId, testCaseId])`
- `@@index([organizationId, testCaseId])`

### TestPlan

Columns: `id`, `organizationId`, `projectId`, `key`, `number`, `name`, `description`, `release`, `status`, `environments`, `startDate`, `endDate`, `ownerId`, `createdById`, `createdAt`, `updatedAt`, `deletedAt`  
Soft delete: yes (`deletedAt`)

- FK (organizationId, projectId) → Project(organizationId, id), on delete Cascade
- `@@unique([organizationId, id])`
- `@@unique([projectId, number])`
- `@@unique([projectId, key])`
- `@@index([organizationId, projectId, status])`

### TestPlanCase

Columns: `id`, `organizationId`, `testPlanId`, `testCaseId`, `assigneeId`, `position`, `createdAt`, `updatedAt`

- FK (organizationId, testPlanId) → TestPlan(organizationId, id), on delete Cascade
- FK (organizationId, testCaseId) → TestCase(organizationId, id), on delete Cascade
- `@@unique([testPlanId, testCaseId])`
- `@@index([organizationId, testCaseId])`

### TestRun

Columns: `id`, `organizationId`, `projectId`, `testPlanId`, `regressionSuiteId`, `name`, `environment`, `buildVersion`, `status`, `startedAt`, `completedAt`, `createdById`, `createdAt`, `updatedAt`

- FK (organizationId, projectId) → Project(organizationId, id), on delete Cascade
- FK (testPlanId) → TestPlan(id), on delete SetNull
- FK (regressionSuiteId) → RegressionSuite(id), on delete SetNull
- `@@unique([organizationId, id])`
- `@@index([organizationId, projectId, status])`
- `@@index([testPlanId])`

### TestExecution

Columns: `id`, `organizationId`, `testRunId`, `testCaseId`, `testCaseVersionId`, `assigneeId`, `status`, `actualResult`, `notes`, `durationSec`, `executedById`, `executedAt`, `createdAt`, `updatedAt`

- FK (organizationId, testRunId) → TestRun(organizationId, id), on delete Cascade
- FK (organizationId, testCaseId) → TestCase(organizationId, id), on delete Cascade
- FK (organizationId, testCaseVersionId) → TestCaseVersion(organizationId, id), on delete Restrict
- `@@unique([organizationId, id])`
- `@@unique([testRunId, testCaseId])`
- `@@index([organizationId, assigneeId, status])`
- `@@index([organizationId, testCaseId, executedAt])`

### TestStepExecution

Columns: `id`, `organizationId`, `testExecutionId`, `testStepId`, `status`, `actualResult`, `createdAt`, `updatedAt`

- FK (organizationId, testExecutionId) → TestExecution(organizationId, id), on delete Cascade
- FK (organizationId, testStepId) → TestStep(organizationId, id), on delete Restrict
- `@@unique([testExecutionId, testStepId])`
- `@@index([organizationId])`

### Defect

Columns: `id`, `organizationId`, `projectId`, `key`, `number`, `title`, `description`, `stepsToReproduce`, `expectedResult`, `actualResult`, `severity`, `priority`, `status`, `module`, `environment`, `foundInBuild`, `fixedInBuild`, `labels`, `assigneeId`, `reporterId`, `testExecutionId`, `testCaseId`, `requirementId`, `duplicateOfId`, `aiDrafted`, `resolvedAt`, `closedAt`, `createdAt`, `updatedAt`, `deletedAt`  
Soft delete: yes (`deletedAt`)

- FK (organizationId, projectId) → Project(organizationId, id), on delete Cascade
- FK (testExecutionId) → TestExecution(id), on delete SetNull
- FK (testCaseId) → TestCase(id), on delete SetNull
- FK (requirementId) → Requirement(id), on delete SetNull
- FK (duplicateOfId) → Defect(id), on delete SetNull
- `@@unique([organizationId, id])`
- `@@unique([projectId, number])`
- `@@unique([projectId, key])`
- `@@index([organizationId, projectId, status, severity])`
- `@@index([organizationId, assigneeId, status])`
- `@@index([organizationId, projectId, createdAt])`

### DefectComment

Columns: `id`, `organizationId`, `defectId`, `authorId`, `body`, `mentions`, `createdAt`, `updatedAt`, `deletedAt`  
Soft delete: yes (`deletedAt`)

- FK (organizationId, defectId) → Defect(organizationId, id), on delete Cascade
- `@@index([organizationId, defectId, createdAt])`

### DefectAttachment

Columns: `id`, `organizationId`, `defectId`, `fileName`, `mimeType`, `sizeBytes`, `storageKey`, `checksum`, `uploadedById`, `createdAt`, `updatedAt`

- FK (organizationId, defectId) → Defect(organizationId, id), on delete Cascade
- `@@index([organizationId, defectId])`

### RegressionSuite

Columns: `id`, `organizationId`, `projectId`, `name`, `description`, `kind`, `rule`, `ownerId`, `createdById`, `createdAt`, `updatedAt`, `deletedAt`  
Soft delete: yes (`deletedAt`)

- FK (organizationId, projectId) → Project(organizationId, id), on delete Cascade
- `@@unique([organizationId, id])`
- `@@unique([projectId, name])`
- `@@index([organizationId, projectId])`

### RegressionSuiteCase

Columns: `id`, `organizationId`, `regressionSuiteId`, `testCaseId`, `reason`, `riskScore`, `position`, `addedById`, `createdAt`, `updatedAt`

- FK (organizationId, regressionSuiteId) → RegressionSuite(organizationId, id), on delete Cascade
- FK (organizationId, testCaseId) → TestCase(organizationId, id), on delete Cascade
- `@@unique([regressionSuiteId, testCaseId])`
- `@@index([organizationId, testCaseId])`

### AIConversation

Columns: `id`, `organizationId`, `projectId`, `userId`, `title`, `createdAt`, `updatedAt`, `deletedAt`  
Soft delete: yes (`deletedAt`)

- FK (projectId) → Project(id), on delete SetNull
- `@@unique([organizationId, id])`
- `@@index([organizationId, userId, updatedAt])`

### AIMessage

Columns: `id`, `organizationId`, `conversationId`, `role`, `content`, `model`, `inputTokens`, `outputTokens`, `createdAt`, `updatedAt`

- FK (organizationId, conversationId) → AIConversation(organizationId, id), on delete Cascade
- `@@index([organizationId, conversationId, createdAt])`

### AIGeneration

Columns: `id`, `organizationId`, `projectId`, `conversationId`, `requirementId`, `kind`, `status`, `title`, `input`, `output`, `itemsProduced`, `itemsAccepted`, `model`, `promptVersion`, `confidence`, `error`, `pinned`, `savedAt`, `tags`, `requestedById`, `startedAt`, `completedAt`, `createdAt`, `updatedAt`

- FK (organizationId, projectId) → Project(organizationId, id), on delete Cascade
- FK (conversationId) → AIConversation(id), on delete SetNull
- FK (requirementId) → Requirement(id), on delete SetNull
- `@@unique([organizationId, id])`
- `@@index([organizationId, projectId, createdAt])`
- `@@index([organizationId, status])`

### AIUsage

Columns: `id`, `organizationId`, `generationId`, `userId`, `feature`, `model`, `inputTokens`, `outputTokens`, `cacheReadTokens`, `cacheWriteTokens`, `costMicroUsd`, `latencyMs`, `stopReason`, `createdAt`, `updatedAt`

- FK (generationId) → AIGeneration(id), on delete SetNull
- `@@index([organizationId, createdAt])`

### Notification

Columns: `id`, `organizationId`, `userId`, `type`, `title`, `body`, `href`, `actorId`, `entityType`, `entityId`, `readAt`, `createdAt`, `updatedAt`

- FK (userId) → User(id), on delete Cascade
- `@@index([organizationId, userId, readAt, createdAt])`

### ActivityLog

Columns: `id`, `organizationId`, `projectId`, `actorId`, `actorType`, `action`, `entityType`, `entityId`, `entityKey`, `summary`, `metadata`, `createdAt`, `updatedAt`

- FK (projectId) → Project(id), on delete SetNull
- `@@index([organizationId, createdAt(sort: Desc)])`
- `@@index([organizationId, projectId, createdAt(sort: Desc)])`
- `@@index([organizationId, entityType, entityId])`

### Integration

Columns: `id`, `organizationId`, `provider`, `name`, `status`, `config`, `credentialsRef`, `lastSyncAt`, `lastError`, `createdById`, `createdAt`, `updatedAt`

- `@@unique([organizationId, provider, name])`

### Subscription

Columns: `id`, `organizationId`, `plan`, `status`, `seats`, `aiCreditsMonthly`, `stripeCustomerId`, `stripeSubscriptionId`, `currentPeriodStart`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `createdAt`, `updatedAt`


### Invoice

Columns: `id`, `organizationId`, `subscriptionId`, `number`, `status`, `currency`, `subtotalCents`, `taxCents`, `totalCents`, `periodStart`, `periodEnd`, `issuedAt`, `paidAt`, `stripeInvoiceId`, `hostedUrl`, `createdAt`, `updatedAt`

- FK (subscriptionId) → Subscription(id), on delete SetNull
- `@@index([organizationId, issuedAt(sort: Desc)])`

