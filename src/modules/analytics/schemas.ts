/** Analytics inputs. Client-importable. */
import { z } from "zod";
import { projectKey } from "@/shared/validation";

export const analyticsRangeSchema = z.object({
  projectKey: projectKey.optional(),
  days: z.coerce.number().int().min(7).max(365).default(30),
});
export type AnalyticsRange = z.infer<typeof analyticsRangeSchema>;
