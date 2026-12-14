import "server-only";
import { z } from "zod";

/**
 * Server environment, validated once on first use.
 * Variables for later phases are optional until that phase lands.
 */
const serverSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().url(),
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().optional(),
    CLERK_SECRET_KEY: z.string().optional(),
    CLERK_WEBHOOK_SIGNING_SECRET: z.string().optional(),
    /**
     * Development only: act as this seeded user when Clerk is not configured.
     * Refused in production.
     */
    AUTH_DEV_USER_EMAIL: z.string().email().optional(),
    ANTHROPIC_API_KEY: z.string().optional(),
    S3_ENDPOINT: z.string().url().optional(),
    S3_REGION: z.string().default("auto"),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  })
  // The dev login never works in production. It is dropped there instead of failing,
  // so `next build` / `next start` still run with a developer's .env.local in place.
  .transform((e) => (e.NODE_ENV === "production" ? { ...e, AUTH_DEV_USER_EMAIL: undefined } : e));

export type ServerEnv = z.infer<typeof serverSchema>;

export function parseEnv(source: Record<string, string | undefined>): ServerEnv {
  // Treat empty values (KEY="" in .env files) as unset.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && v.trim() !== ""));
  const result = serverSchema.safeParse(cleaned);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  return result.data;
}

let cached: ServerEnv | undefined;

/** Lazily parsed so that `next build` does not need runtime secrets. */
export function env(): ServerEnv {
  cached ??= parseEnv(process.env);
  return cached;
}

export function isClerkConfigured(): boolean {
  const e = env();
  return Boolean(e.CLERK_SECRET_KEY && e.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
}
