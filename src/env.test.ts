import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

describe("parseEnv", () => {
  it("accepts a minimal valid environment", () => {
    const env = parseEnv({ DATABASE_URL: "postgresql://u:p@localhost:5432/db" });
    expect(env.NODE_ENV).toBe("development");
    expect(env.S3_REGION).toBe("auto");
  });

  it("reports missing variables by name", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });
});
