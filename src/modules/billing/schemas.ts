/** Billing inputs. Client-importable. */
import { z } from "zod";

export const setCancelAtPeriodEndSchema = z.object({ cancelAtPeriodEnd: z.boolean() });
export type SetCancelInput = z.infer<typeof setCancelAtPeriodEndSchema>;
