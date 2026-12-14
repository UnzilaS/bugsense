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

describe("AUTH_DEV_USER_EMAIL", () => {
  const base = { DATABASE_URL: "postgresql://u:p@localhost:5432/db" };
  it("is ignored in production, without failing the build", () => {
    const env = parseEnv({ ...base, NODE_ENV: "production", AUTH_DEV_USER_EMAIL: "maya@acme.dev" });
    expect(env.AUTH_DEV_USER_EMAIL).toBeUndefined();
  });
  it("is kept in development", () => {
    expect(parseEnv({ ...base, AUTH_DEV_USER_EMAIL: "maya@acme.dev" }).AUTH_DEV_USER_EMAIL).toBe("maya@acme.dev");
  });
  it("treats empty values as unset", () => {
    const env = parseEnv({ ...base, AUTH_DEV_USER_EMAIL: "", S3_ENDPOINT: "", CLERK_SECRET_KEY: "" });
    expect(env.AUTH_DEV_USER_EMAIL).toBeUndefined();
    expect(env.S3_ENDPOINT).toBeUndefined();
  });
});
