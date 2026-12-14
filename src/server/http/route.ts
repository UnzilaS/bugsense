import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getServiceContext, type ServiceContext } from "@/server/auth/session";
import { ERROR_HTTP_STATUS } from "@/shared/types";
import { toActionError } from "./errors";
import { toJson } from "./serialize";

type Params = Record<string, string | string[] | undefined>;

export type RouteHandler<P extends Params> = (args: {
  ctx: ServiceContext;
  req: Request;
  params: P;
}) => Promise<unknown>;

export function errorResponse(err: unknown) {
  const error = toActionError(err);
  return NextResponse.json({ error }, { status: ERROR_HTTP_STATUS[error.code] });
}

/**
 * Wrap a Route Handler: authenticate, build the tenant-scoped context, run the handler,
 * and map errors to `{ error: { code, message, fieldErrors? } }` with the right status.
 * Success bodies are `{ data }` (201 for POST).
 */
export function route<P extends Params = Params>(handler: RouteHandler<P>) {
  return async (req: Request, context: { params: Promise<P> }) => {
    try {
      const ctx = await getServiceContext();
      const params = (await context?.params) ?? ({} as P);
      const data = await handler({ ctx, req, params });
      if (data === undefined) return new NextResponse(null, { status: 204 });
      return NextResponse.json({ data: toJson(data) }, { status: req.method === "POST" ? 201 : 200 });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/** Parse a JSON body with a Zod schema. Invalid JSON is a validation error. */
export async function readBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = undefined;
  }
  return schema.parse(body ?? {});
}

/**
 * Read list parameters from the query string:
 * ?q=..&cursor=..&limit=..&sort=field:dir,field2:dir&<filter>=a&<filter>=b
 */
export function readListParams(req: Request) {
  const url = new URL(req.url);
  const reserved = new Set(["q", "cursor", "limit", "sort"]);
  const filters: Record<string, string | string[]> = {};
  for (const key of new Set(url.searchParams.keys())) {
    if (reserved.has(key)) continue;
    const all = url.searchParams.getAll(key).flatMap((v) => v.split(",")).filter(Boolean);
    filters[key] = all.length === 1 ? all[0] : all;
  }
  const sort = url.searchParams
    .get("sort")
    ?.split(",")
    .filter(Boolean)
    .map((s) => {
      const [field, dir] = s.split(":");
      return { field, dir: dir === "asc" ? ("asc" as const) : ("desc" as const) };
    });
  return {
    q: url.searchParams.get("q") ?? undefined,
    cursor: url.searchParams.get("cursor"),
    limit: url.searchParams.has("limit") ? Number(url.searchParams.get("limit")) : undefined,
    sort,
    filters,
  };
}

/**
 * Parse a JSON body merged with path parameters (path wins), so one Zod schema
 * validates both, e.g. PATCH /projects/PAY/defects/PAY-D-3 with { status }.
 */
export async function readInput<S extends z.ZodType>(
  req: Request,
  schema: S,
  fromPath: Record<string, unknown>,
): Promise<z.infer<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = undefined;
  }
  const obj = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  return schema.parse({ ...obj, ...fromPath });
}
