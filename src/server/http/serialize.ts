/**
 * Make a value plain JSON: Dates become ISO strings, BigInt becomes number.
 * DTOs returned to the frontend must not contain Prisma objects.
 */
export function toJson<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_k, v) => (typeof v === "bigint" ? Number(v) : v)),
  ) as T;
}
