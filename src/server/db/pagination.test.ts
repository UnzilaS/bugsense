import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor, filterList, MAX_LIMIT, orderByFrom, pageWindow, toPage } from "./pagination";

describe("pagination", () => {
  it("round-trips an opaque cursor", () => {
    expect(decodeCursor(encodeCursor(150))).toBe(150);
    expect(decodeCursor(null)).toBe(0);
  });
  it("rejects tampered cursors", () => {
    expect(() => decodeCursor("not-a-cursor")).toThrow(/Invalid cursor/);
    expect(() => decodeCursor(Buffer.from('{"o":-5}').toString("base64url"))).toThrow();
  });
  it("clamps the page size", () => {
    expect(pageWindow({ limit: 10_000 }).take).toBe(MAX_LIMIT);
    expect(pageWindow({ limit: 0 }).take).toBe(1);
    expect(pageWindow({}).take).toBe(50);
  });
  it("only returns a next cursor when more rows exist", () => {
    expect(toPage([1, 2], 2, 0, 2).nextCursor).toBeNull();
    const p = toPage([1, 2], 5, 0, 2);
    expect(decodeCursor(p.nextCursor)).toBe(2);
  });
  it("only sorts by allowed fields", () => {
    expect(orderByFrom([{ field: "password", dir: "asc" }], ["title"], [{ createdAt: "desc" }])).toEqual([{ createdAt: "desc" }]);
    expect(orderByFrom([{ field: "title", dir: "asc" }], ["title"], [])).toEqual([{ title: "asc" }]);
  });
  it("normalizes filters to lists", () => {
    expect(filterList("a")).toEqual(["a"]);
    expect(filterList(["", "b"])).toEqual(["b"]);
    expect(filterList(undefined)).toBeUndefined();
  });
});
