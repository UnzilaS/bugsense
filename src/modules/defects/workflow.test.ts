import { describe, expect, it } from "vitest";
import { canTransition } from "./workflow";

describe("defect workflow", () => {
  it("lets leads (triage) make any change", () => {
    expect(canTransition("NEW", "CLOSED", { canTriage: true, isAssignee: false })).toBe(true);
  });
  it("lets an assigned developer move work forward but not close it", () => {
    const dev = { canTriage: false, projectRole: "DEVELOPER" as const, isAssignee: true };
    expect(canTransition("TRIAGED", "IN_PROGRESS", dev)).toBe(true);
    expect(canTransition("IN_PROGRESS", "RESOLVED", dev)).toBe(true);
    expect(canTransition("RESOLVED", "CLOSED", dev)).toBe(false);
    expect(canTransition("NEW", "TRIAGED", dev)).toBe(false);
  });
  it("blocks developers on defects assigned to someone else", () => {
    expect(canTransition("TRIAGED", "IN_PROGRESS", { canTriage: false, projectRole: "DEVELOPER", isAssignee: false })).toBe(false);
  });
  it("lets QA verify, close and reopen", () => {
    const qa = { canTriage: false, projectRole: "QA_ENGINEER" as const, isAssignee: false };
    expect(canTransition("READY_FOR_RETEST", "VERIFIED", qa)).toBe(true);
    expect(canTransition("VERIFIED", "CLOSED", qa)).toBe(true);
    expect(canTransition("CLOSED", "REOPENED", qa)).toBe(true);
    expect(canTransition("NEW", "IN_PROGRESS", qa)).toBe(false);
  });
  it("gives viewers and product no transitions", () => {
    expect(canTransition("NEW", "TRIAGED", { canTriage: false, projectRole: "VIEWER", isAssignee: false })).toBe(false);
    expect(canTransition("NEW", "TRIAGED", { canTriage: false, projectRole: "PRODUCT", isAssignee: true })).toBe(false);
  });
  it("treats no change as allowed", () => {
    expect(canTransition("NEW", "NEW", { canTriage: false, isAssignee: false })).toBe(true);
  });
});
