import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ForbiddenError, NotFoundError, TenancyViolationError } from "@/core/errors";
import { Prisma } from "@/generated/prisma/client";
import { toActionError } from "./errors";

describe("toActionError", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});

  it("keeps app errors", () => {
    expect(toActionError(new ForbiddenError())).toMatchObject({ code: "FORBIDDEN" });
    expect(toActionError(new NotFoundError("Defect"))).toMatchObject({ code: "NOT_FOUND", message: "Defect not found." });
  });
  it("reports tenancy violations as not found, without detail", () => {
    const e = toActionError(new TenancyViolationError("org a tried org b"));
    expect(e).toEqual({ code: "NOT_FOUND", message: "Record not found." });
  });
  it("maps Zod errors to field errors", () => {
    const r = z.object({ title: z.string().min(3) }).safeParse({ title: "x" });
    const e = toActionError(r.error);
    expect(e.code).toBe("VALIDATION");
    expect(e.fieldErrors?.title?.length).toBe(1);
  });
  it("maps unique violations to conflict", () => {
    const err = new Prisma.PrismaClientKnownRequestError("Unique constraint failed on users_email_key", { code: "P2002", clientVersion: "7" });
    expect(toActionError(err)).toEqual({ code: "CONFLICT", message: "A record with these values already exists." });
  });
  it("never leaks unknown error details", () => {
    const e = toActionError(new Error("connect ECONNREFUSED postgresql://bugsense:secret@db:5432"));
    expect(e.code).toBe("INTERNAL");
    expect(JSON.stringify(e)).not.toContain("secret");
  });
});
