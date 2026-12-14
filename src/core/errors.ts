/** Base class for expected, user-facing errors. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly code: "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "CONFLICT" | "TENANCY",
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to do this.") {
    super(message, "FORBIDDEN");
  }
}

/** Raised when a query on a tenant model is not scoped to the current organization. */
export class TenancyViolationError extends AppError {
  constructor(message: string) {
    super(message, "TENANCY");
  }
}
