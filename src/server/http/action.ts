import "server-only";
import { z } from "zod";
import { getServiceContext, type ServiceContext } from "@/server/auth/session";
import type { ActionResult } from "@/shared/types";
import { toActionError } from "./errors";
import { toJson } from "./serialize";

/**
 * Build a Server Action body: validate input with Zod, authenticate, run the service,
 * and return an ActionResult. Never throws to the client.
 *
 *   export async function createProjectAction(input: unknown) {
 *     "use server";
 *     return runAction(createProjectSchema, input, (ctx, data) => projects.create(ctx, data));
 *   }
 */
export async function runAction<S extends z.ZodType, T>(
  schema: S,
  input: unknown,
  fn: (ctx: ServiceContext, data: z.infer<S>) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const data = schema.parse(input);
    const ctx = await getServiceContext();
    return { ok: true, data: toJson(await fn(ctx, data)) };
  } catch (err) {
    return { ok: false, error: toActionError(err) };
  }
}

/** For read loaders used by Server Components: throws AppError instead of returning a result. */
export async function runQuery<T>(fn: (ctx: ServiceContext) => Promise<T>): Promise<T> {
  const ctx = await getServiceContext();
  return toJson(await fn(ctx));
}
