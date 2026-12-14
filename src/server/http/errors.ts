import "server-only";
import { z } from "zod";
import { AppError, TenancyViolationError } from "@/core/errors";
import { Prisma } from "@/generated/prisma/client";
import type { ActionError } from "@/shared/types";

/**
 * Turn any thrown value into a safe, user-facing error.
 * Database and unknown errors never leak details (SQL, connection strings, stack traces).
 */
export function toActionError(err: unknown): ActionError {
  if (err instanceof TenancyViolationError) {
    console.error("[tenancy]", err.detail);
    return { code: err.code, message: err.message };
  }
  if (err instanceof AppError) {
    return { code: err.code, message: err.message, ...(err.fieldErrors && { fieldErrors: err.fieldErrors }) };
  }
  if (err instanceof z.ZodError) {
    return {
      code: "VALIDATION",
      message: "Some fields are invalid.",
      fieldErrors: z.flattenError(err).fieldErrors as Record<string, string[]>,
    };
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return { code: "CONFLICT", message: "A record with these values already exists." };
    }
    if (err.code === "P2025") return { code: "NOT_FOUND", message: "Record not found." };
    if (err.code === "P2003") {
      return { code: "VALIDATION", message: "A referenced record does not exist." };
    }
  }
  console.error("[unexpected]", err);
  return { code: "INTERNAL", message: "Something went wrong. Please try again." };
}
