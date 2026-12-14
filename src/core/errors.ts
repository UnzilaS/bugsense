import type { ActionErrorCode } from "@/shared/types";

/** Base class for expected errors. `message` must be safe to show to the user. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly code: ActionErrorCode,
    readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class UnauthenticatedError extends AppError {
  constructor(message = "Please sign in to continue.") {
    super(message, "UNAUTHENTICATED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to do this.") {
    super(message, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(what = "Record") {
    super(`${what} not found.`, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, "CONFLICT");
  }
}

export class ValidationError extends AppError {
  constructor(message: string, fieldErrors?: Record<string, string[]>) {
    super(message, "VALIDATION", fieldErrors);
  }
}

/**
 * Raised when a query on a tenant model is not scoped to the current organization.
 * Reported to the caller as NOT_FOUND so it never confirms that a record exists elsewhere.
 */
export class TenancyViolationError extends AppError {
  constructor(readonly detail: string) {
    super("Record not found.", "NOT_FOUND");
    this.name = "TenancyViolationError";
  }
}
