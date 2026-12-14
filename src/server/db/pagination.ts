import { ValidationError } from "@/core/errors";
import type { ListParams, Page } from "@/shared/types";

export const DEFAULT_LIMIT = 50;
export const MAX_LIMIT = 200;

/** Opaque cursor. Encodes an offset so it works with any sort order. */
export function encodeCursor(offset: number): string {
  return Buffer.from(JSON.stringify({ o: offset })).toString("base64url");
}

export function decodeCursor(cursor: string | null | undefined): number {
  if (!cursor) return 0;
  try {
    const { o } = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as { o: unknown };
    if (typeof o === "number" && Number.isInteger(o) && o >= 0) return o;
  } catch {
    /* fall through */
  }
  throw new ValidationError("Invalid cursor.");
}

export function pageWindow(params: Pick<ListParams, "cursor" | "limit">) {
  const limit = Math.min(Math.max(params.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
  return { skip: decodeCursor(params.cursor), take: limit };
}

export function toPage<T>(items: T[], total: number, skip: number, take: number): Page<T> {
  const next = skip + items.length;
  return { items, total, nextCursor: next < total && items.length === take ? encodeCursor(next) : null };
}

/**
 * Build a Prisma orderBy from ListParams.sort, allowing only known fields.
 * Falls back to `fallback` when nothing valid is requested.
 */
export function orderByFrom<F extends string>(
  sort: ListParams["sort"],
  allowed: readonly F[],
  fallback: Record<string, "asc" | "desc">[],
): Record<string, "asc" | "desc">[] {
  const valid = (sort ?? []).filter((s) => (allowed as readonly string[]).includes(s.field));
  return valid.length ? valid.map((s) => ({ [s.field]: s.dir })) : fallback;
}

/** Read a filter as a list of strings. */
export function filterList(value: string | string[] | undefined): string[] | undefined {
  if (value === undefined) return undefined;
  const list = (Array.isArray(value) ? value : [value]).filter(Boolean);
  return list.length ? list : undefined;
}
