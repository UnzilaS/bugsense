/**
 * View models the pages render. Server pages map backend DTOs (src/modules/*) into these.
 * Enum-like values are the lower-case form of the database enums.
 */

export type Priority = "critical" | "high" | "medium" | "low"
export type Severity = "blocker" | "critical" | "major" | "minor" | "trivial"
export type RunStatus = "passed" | "failed" | "blocked" | "skipped" | "untested" | "in_progress"
export type DefectStatus = "new" | "triaged" | "in_progress" | "in_review" | "resolved" | "ready_for_retest" | "verified" | "closed" | "reopened" | "wont_fix" | "duplicate"
export type CaseType = "functional" | "negative" | "boundary" | "security" | "performance" | "accessibility" | "usability"
export type Automation = "manual" | "automated" | "to_automate"
export type Role = "Owner" | "Admin" | "QA Lead" | "QA Engineer" | "Developer" | "Product" | "Viewer"

export type User = { id: string; name: string; email: string; initials: string; role: Role; color: string; title: string; status: "active" | "invited" | "deactivated"; lastActive: string }
export type Project = { key: string; name: string; description: string; lead: string; color: string; passRate: number; coverage: number; openDefects: number; cases: number; requirements: number; members: string[]; health: "healthy" | "at_risk" | "critical"; release: string; updatedAt: string; starred: boolean }
export type Requirement = { key: string; project: string; title: string; type: "story" | "epic" | "feature" | "bug_fix" | "non_functional"; priority: Priority; status: "draft" | "in_review" | "approved" | "implemented" | "deprecated"; coverage: number; linkedCases: number; owner: string; module: string; updatedAt: string; aiQuality: number; criteria: string[]; criteriaCount?: number }
export type TestStep = { action: string; expected: string; data?: string }
export type TestCase = { key: string; project: string; title: string; type: CaseType; priority: Priority; automation: Automation; status: "draft" | "ready" | "deprecated"; module: string; folder: string; owner: string; lastRun: RunStatus; lastRunAt: string; requirement: string; source: "manual" | "ai" | "import"; tags: string[]; steps: TestStep[]; preconditions: string; flaky: boolean; version: number; avgDuration: number; isRegression?: boolean; needsReview?: boolean }
export type Defect = { key: string; project: string; title: string; severity: Severity; priority: Priority; status: DefectStatus; assignee: string; reporter: string; module: string; environment: string; createdAt: string; updatedAt: string; linkedCase?: string; ageDays: number; aiDuplicateOf?: string; description: string; steps: string[]; expected: string; actual: string; labels: string[]; comments?: number }
export type TestPlan = { key: string; project: string; name: string; release: string; status: "draft" | "active" | "completed" | "archived"; owner: string; start: string; end: string; total: number; passed: number; failed: number; blocked: number; untested: number; environments: string[]; caseCount?: number; latestRunId?: string | null }
export type Execution = { id: string; plan: string; caseKey: string; title: string; assignee: string; status: RunStatus; environment: string; duration: number; executedAt: string; defects: number; priority: Priority }
export type Notification = { id: string; type: "mention" | "assignment" | "defect" | "ai" | "run" | "system"; title: string; body: string; at: string; read: boolean; actor?: string; href: string }
export type Activity = { id: string; actor: string; verb: string; target: string; targetHref: string; at: string; kind: "case" | "defect" | "run" | "ai" | "requirement" | "plan" }
export type Task = { id: string; title: string; kind: "run" | "review" | "defect" | "requirement" | "ai_review"; ref: string; href: string; project: string; due: string; priority: Priority; status: "todo" | "in_progress" | "done"; estimate: string }
export type AiGeneration = { id: string; kind: "test_cases" | "edge_cases" | "defect_draft" | "regression_selection" | "requirement_review" | "risk_analysis"; title: string; source: string; project: string; by: string; at: string; status: "completed" | "running" | "failed" | "partially_accepted"; produced: number; accepted: number; tokens: number; durationSec: number; model: string; confidence: number }
export type SavedResult = { id: string; title: string; kind: AiGeneration["kind"]; project: string; savedBy: string; at: string; items: number; tags: string[]; summary: string; pinned: boolean }
export type RegressionSuite = { id: string; name: string; project: string; kind: "static" | "rule_based" | "ai_selected"; cases: number; lastRun: string; passRate: number; avgDuration: string; owner: string; trend: number[]; status: "healthy" | "flaky" | "failing" }
export type Integration = { id: string; name: string; category: "Issue tracking" | "Source control" | "CI/CD" | "Communication" | "Automation" | "Identity"; description: string; connected: boolean; color: string; letter: string; lastSync?: string; popular?: boolean }
