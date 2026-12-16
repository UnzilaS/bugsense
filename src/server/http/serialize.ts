/**
 * Make a value plain JSON: Dates become ISO strings, BigInt becomes number.
 * DTOs returned to the frontend must not contain Prisma objects.
 */
export function toJson<T>(value: T): T {
  // Services that return nothing (e.g. remove member) have no body to serialize.
  if (value === undefined) return value;
  return JSON.parse(
    JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? Number(v) : v)),
  ) as T;
}
