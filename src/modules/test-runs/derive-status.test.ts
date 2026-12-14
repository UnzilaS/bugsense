import { describe, expect, it } from "vitest";

process.env.DATABASE_URL ??= "postgresql://test:test@localhost:5432/test";
const { deriveStatus } = await import("./service");

describe("deriveStatus", () => {
  it("fails if any step failed, then blocked", () => {
    expect(deriveStatus(["PASSED", "FAILED", "BLOCKED"], 3)).toBe("FAILED");
    expect(deriveStatus(["PASSED", "BLOCKED"], 3)).toBe("BLOCKED");
  });
  it("passes only when every step passed", () => {
    expect(deriveStatus(["PASSED", "PASSED"], 2)).toBe("PASSED");
    expect(deriveStatus(["PASSED"], 2)).toBe("IN_PROGRESS");
  });
  it("handles skipped and untested", () => {
    expect(deriveStatus(["SKIPPED", "SKIPPED"], 2)).toBe("SKIPPED");
    expect(deriveStatus([], 2)).toBe("UNTESTED");
  });
});
