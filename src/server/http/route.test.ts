import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ForbiddenError, UnauthenticatedError } from "@/core/errors";

let getServiceContext: () => Promise<unknown>;
vi.mock("@/server/auth/session", () => ({ getServiceContext: () => getServiceContext() }));

const { route, readInput, readListParams } = await import("./route");
const ctx = { actor: { userId: "u1" }, db: {} };

describe("route()", () => {
  beforeEach(() => {
    getServiceContext = async () => ctx;
  });

  it("returns { data } and 201 on POST", async () => {
    const h = route(async () => ({ id: "1", at: new Date("2026-01-01T00:00:00Z") }));
    const res = await h(new Request("http://x/api", { method: "POST" }), { params: Promise.resolve({}) });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ data: { id: "1", at: "2026-01-01T00:00:00.000Z" } });
  });
  it("returns 401 when nobody is signed in, before running the handler", async () => {
    getServiceContext = () => Promise.reject(new UnauthenticatedError());
    const handler = vi.fn();
    const res = await route(handler)(new Request("http://x/api"), { params: Promise.resolve({}) });
    expect(res.status).toBe(401);
    expect(handler).not.toHaveBeenCalled();
    expect((await res.json()).error.code).toBe("UNAUTHENTICATED");
  });
  it("maps forbidden and validation errors", async () => {
    const forbidden = await route(async () => {
      throw new ForbiddenError();
    })(new Request("http://x/api"), { params: Promise.resolve({}) });
    expect(forbidden.status).toBe(403);
    const invalid = await route(async ({ req }) => readInput(req, z.object({ name: z.string().min(2) }), {}))(
      new Request("http://x/api", { method: "POST", body: JSON.stringify({ name: "x" }) }),
      { params: Promise.resolve({}) },
    );
    expect(invalid.status).toBe(422);
    expect((await invalid.json()).error.fieldErrors.name).toBeDefined();
  });
  it("lets path params win over body fields", async () => {
    const req = new Request("http://x/api", { method: "POST", body: JSON.stringify({ projectKey: "EVIL", title: "t" }) });
    const out = await readInput(req, z.object({ projectKey: z.string(), title: z.string() }), { projectKey: "PAY" });
    expect(out.projectKey).toBe("PAY");
  });
  it("reads list params", () => {
    const p = readListParams(new Request("http://x/api?q=refund&limit=10&sort=title:asc,createdAt:desc&status=NEW,TRIAGED&module=Core"));
    expect(p).toMatchObject({ q: "refund", limit: 10, filters: { status: ["NEW", "TRIAGED"], module: "Core" } });
    expect(p.sort).toEqual([{ field: "title", dir: "asc" }, { field: "createdAt", dir: "desc" }]);
  });
});
