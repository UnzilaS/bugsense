/** Reusable Zod pieces. Client-importable. */
import { z } from "zod";

export const id = z.string().uuid();
export const projectKey = z
  .string()
  .trim()
  .regex(/^[A-Za-z][A-Za-z0-9]{1,9}$/, "Use 2–10 letters or digits, starting with a letter.")
  .transform((s) => s.toUpperCase());
export const entityKey = z.string().trim().min(3).max(40).transform((s) => s.toUpperCase());

export const title = z.string().trim().min(3, "Too short.").max(200, "Too long.");
export const longText = z.string().trim().max(20_000);
export const optionalText = longText.optional().nullable();
export const shortText = z.string().trim().max(120);
export const tags = z.array(z.string().trim().min(1).max(40)).max(30);
export const isoDate = z.coerce.date();

export const listParamsSchema = z.object({
  q: z.string().trim().max(200).optional(),
  filters: z.record(z.string(), z.union([z.string(), z.array(z.string())]).optional()).optional(),
  sort: z
    .array(z.object({ field: z.string().max(40), dir: z.enum(["asc", "desc"]) }))
    .max(3)
    .optional(),
  cursor: z.string().max(200).nullable().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});
