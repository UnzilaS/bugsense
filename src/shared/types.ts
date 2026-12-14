/**
 * Types shared by the backend and the frontend. Client-importable: no server imports.
 * Contract: docs/FRONTEND_DATA_CONTRACTS.md and docs/BACKEND.md.
 */
import type { OrgPermission, ProjectPermission } from "@/core/rbac/permissions";

export type ActionErrorCode =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "BUDGET_EXCEEDED"
  | "INTERNAL";

export type ActionError = {
  code: ActionErrorCode;
  /** Safe to show in a toast. */
  message: string;
  /** Shape of z.flattenError(err).fieldErrors. */
  fieldErrors?: Record<string, string[]>;
};

export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: ActionError };

export type SortDir = "asc" | "desc";

export type ListParams<F = Record<string, string | string[] | undefined>> = {
  q?: string;
  filters?: F;
  /** First entry is the primary sort. */
  sort?: { field: string; dir: SortDir }[];
  /** Opaque. null or absent means the first page. */
  cursor?: string | null;
  /** Default 50, max 200. */
  limit?: number;
};

export type Page<T> = {
  items: T[];
  nextCursor: string | null;
  /** Count for q + filters, ignoring the cursor. */
  total: number;
};

export type Can = Partial<Record<ProjectPermission | OrgPermission, boolean>>;

export type UserRef = { id: string; name: string; initials: string; avatarUrl?: string | null };

/** HTTP status for each error code, used by the REST API. */
export const ERROR_HTTP_STATUS: Record<ActionErrorCode, number> = {
  VALIDATION: 422,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  BUDGET_EXCEEDED: 402,
  INTERNAL: 500,
};
