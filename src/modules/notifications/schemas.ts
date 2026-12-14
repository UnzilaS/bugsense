/** Notification inputs. Client-importable. */
import { z } from "zod";
import { id } from "@/shared/validation";

export const markReadSchema = z.object({ ids: z.array(id).min(1).max(200) });
export type MarkReadInput = z.infer<typeof markReadSchema>;
