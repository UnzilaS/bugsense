import type { DefectStatus } from "@/generated/prisma/enums";
import type { ProjectRole } from "@/core/rbac/permissions";

/** Status changes a developer may make (on defects assigned to them). */
const DEVELOPER: Partial<Record<DefectStatus, DefectStatus[]>> = {
  TRIAGED: ["IN_PROGRESS"],
  REOPENED: ["IN_PROGRESS"],
  IN_PROGRESS: ["IN_REVIEW", "RESOLVED"],
  IN_REVIEW: ["IN_PROGRESS", "RESOLVED"],
  RESOLVED: ["READY_FOR_RETEST"],
};

/** Status changes a QA engineer may make. */
const QA: Partial<Record<DefectStatus, DefectStatus[]>> = {
  NEW: ["DUPLICATE"],
  RESOLVED: ["READY_FOR_RETEST", "REOPENED"],
  READY_FOR_RETEST: ["VERIFIED", "REOPENED"],
  VERIFIED: ["CLOSED", "REOPENED"],
  CLOSED: ["REOPENED"],
};

/**
 * Whether a status change is allowed. Leads (defect:triage) may make any change;
 * developers and QA engineers follow their part of the workflow.
 */
export function canTransition(
  from: DefectStatus,
  to: DefectStatus,
  opts: { canTriage: boolean; projectRole?: ProjectRole; isAssignee: boolean },
): boolean {
  if (from === to) return true;
  if (opts.canTriage) return true;
  if (opts.projectRole === "DEVELOPER" && opts.isAssignee) return DEVELOPER[from]?.includes(to) ?? false;
  if (opts.projectRole === "QA_ENGINEER") return QA[from]?.includes(to) ?? false;
  return false;
}

export const OPEN_STATUSES: DefectStatus[] = [
  "NEW",
  "TRIAGED",
  "IN_PROGRESS",
  "IN_REVIEW",
  "RESOLVED",
  "READY_FOR_RETEST",
  "REOPENED",
];
