# BugSense — User Roles and Permissions

Status: Draft v0.1 for approval · Date: 2026-12-14

## 1. Model

Two levels, checked together:

1. **Organization role** (one per membership): Owner, Admin, Member, Viewer.
2. **Project role** (per project, for Members): QA Lead, QA Engineer, Developer, Product (PM/BA), Viewer.

Effective permission = union of org-role grants and project-role grants. Owners and Admins have full access to every project. A Member sees only projects they belong to. A Viewer is read-only everywhere they are added.

Permissions are named `resource:action` and checked in services via `can(ctx, permission, resource)`. The UI hides what a user cannot do, but the server is the authority.

## 2. Organization roles

| Role | Description |
|---|---|
| **Owner** | Created the org. Everything Admin can do, plus billing, delete org, transfer ownership. At least one per org |
| **Admin** | Manage members, roles, projects, integrations, settings, audit log. Full project access |
| **Member** | Access to assigned projects with their project role |
| **Viewer** | Read-only access to assigned projects (stakeholders, auditors). Free seat candidate |

## 3. Project roles

| Role | Typical person | Summary |
|---|---|---|
| **QA Lead** | Test manager | Owns plans, regression, triage, project settings |
| **QA Engineer** | Tester | Writes and generates tests, executes, logs defects |
| **Developer** | Engineer | Works defects, sees tests and results |
| **Product** | PM / BA | Owns requirements, views coverage and reports |
| **Viewer** | Stakeholder | Read-only, dashboards and reports |

## 4. Permission matrix (project level)

✓ = allowed · own = only items they created/are assigned · – = not allowed. Org Owner/Admin = ✓ for all.

| Permission | QA Lead | QA Engineer | Developer | Product | Viewer |
|---|---|---|---|---|---|
| project:view | ✓ | ✓ | ✓ | ✓ | ✓ |
| project:manage (settings, modules, environments, releases, members) | ✓ | – | – | – | – |
| requirement:view | ✓ | ✓ | ✓ | ✓ | ✓ |
| requirement:edit | ✓ | ✓ | – | ✓ | – |
| requirement:delete | ✓ | – | – | ✓ | – |
| requirement:import | ✓ | – | – | ✓ | – |
| ai:quality_check | ✓ | ✓ | – | ✓ | – |
| ai:generate_tests | ✓ | ✓ | – | – | – |
| ai:review_drafts | ✓ | ✓ | – | – | – |
| testcase:view | ✓ | ✓ | ✓ | ✓ | ✓ |
| testcase:edit | ✓ | ✓ | – | – | – |
| testcase:delete | ✓ | own | – | – | – |
| testcase:import_export | ✓ | ✓ | – | – | – |
| plan:view | ✓ | ✓ | ✓ | ✓ | ✓ |
| plan:manage (plans, cycles, assignment) | ✓ | – | – | – | – |
| execution:execute | ✓ | own (assigned) | – | – | – |
| execution:edit_any | ✓ | – | – | – | – |
| defect:view | ✓ | ✓ | ✓ | ✓ | ✓ |
| defect:create | ✓ | ✓ | ✓ | ✓ | – |
| defect:edit | ✓ | own | own (assigned) | own | – |
| defect:triage (severity, priority, assign) | ✓ | – | – | – | – |
| defect:transition | ✓ | retest states | dev states | – | – |
| defect:delete | ✓ | – | – | – | – |
| comment:create | ✓ | ✓ | ✓ | ✓ | – |
| regression:view | ✓ | ✓ | ✓ | ✓ | ✓ |
| regression:manage | ✓ | – | – | – | – |
| ai:regression_select | ✓ | – | – | – | – |
| analytics:view | ✓ | ✓ | ✓ | ✓ | ✓ |
| report:create_share | ✓ | – | – | ✓ | – |
| attachment:upload | ✓ | ✓ | ✓ | ✓ | – |

Defect transitions by role:
- **Developer**: TRIAGED → IN_PROGRESS → FIXED → READY_FOR_RETEST; may propose WONT_FIX (Lead confirms).
- **QA Engineer**: READY_FOR_RETEST → VERIFIED → CLOSED, or → REOPENED; NEW → DUPLICATE.
- **QA Lead**: any transition.

## 5. Organization-level permissions

| Permission | Owner | Admin | Member | Viewer |
|---|---|---|---|---|
| org:view | ✓ | ✓ | ✓ | ✓ |
| org:manage_settings | ✓ | ✓ | – | – |
| org:manage_members (invite, change role, remove) | ✓ | ✓ | – | – |
| org:manage_billing | ✓ | – | – | – |
| org:delete / transfer | ✓ | – | – | – |
| org:view_audit_log | ✓ | ✓ | – | – |
| org:manage_integrations / api_keys | ✓ | ✓ | – | – |
| org:view_ai_usage | ✓ | ✓ | – | – |
| project:create | ✓ | ✓ | setting (default off) | – |

## 6. Rules and edge cases

- Admins cannot remove or demote the last Owner.
- A user's own membership removal revokes sessions for that org immediately (auth provider webhook).
- Viewer seats cannot be given project roles above Viewer.
- API keys (v1.x) carry explicit scopes that map to the same permission names; they act as `actorType = API_KEY` in the audit log.
- Share links for reports are read-only, expire, and are revocable; they never expose raw data beyond the report.
- Custom roles are out of scope for v1; the permission names are designed so custom roles can be added later as stored permission sets.

## 7. Implementation notes

- With Clerk: org roles map to Clerk organization roles (`org:owner`, `org:admin`, `org:member`, `org:viewer`); project roles live in our `ProjectMember` table because Clerk has no project concept.
- Single source of truth for the matrix: `core/rbac/permissions.ts` (typed map), used by services, UI guards, and a generated table in docs.
- Every permission has a unit test, and each journey's E2E spec runs as at least two roles (allowed and denied).
