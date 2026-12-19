import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Todo } from "../../shared/todos.ts";
import type { RequestAuth } from "../request-auth.ts";
import { createTodoRoutes } from "./todos.ts";

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "domi-todos-")); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const owner: RequestAuth = { kind: "loopback", scopes: ["admin"] };
const service: RequestAuth = { kind: "loopback", scopes: ["client"], trust: "service" };
const draft = () => ({
  id: randomUUID(), revision: null, createdAt: 1, completedAt: null,
  title: "  Write  ", notes: "Review", steps: [{ title: "Outline", done: true }],
  due: "2028-02-29", important: true, list: "Work",
});

async function call(body?: unknown, auth = owner) {
  const url = new URL("http://localhost/api/todos");
  const json = vi.fn<(response: ServerResponse, code: number, result: unknown) => void>();
  const res = { setHeader: vi.fn() } as unknown as ServerResponse;
  await createTodoRoutes(dir)({
    path: url.pathname, url, auth, req: {} as IncomingMessage, res,
    method: body === undefined ? "GET" : "POST", readBody: async () => body, json,
  });
  const [, status, result] = json.mock.calls[0]!;
  return { status, items: (result as { items: Todo[] }).items };
}

describe("workspace to-dos", () => {
  it("persists edits, completion and reopening across route instances", async () => {
    expect(await call()).toEqual({ status: 200, items: [] });
    const { items: [item] } = await call([{ type: "save", item: draft() }]);
    expect(item).toMatchObject({ title: "Write", due: "2028-02-29", steps: [{ title: "Outline", done: true }] });
    const done = await call([{ type: "save", item: { ...item, title: "Publish", completedAt: 2 } }]);
    expect(await call()).toEqual(done);
    const reopened = await call([{ type: "save", item: { ...done.items[0], completedAt: null } }]);
    expect(reopened.items[0]).toMatchObject({ title: "Publish", completedAt: null });
    expect(reopened.items[0].revision).not.toBe(item.revision);
  });

  it("rejects a stale batch without deleting any items, and restores a clear with new revisions", async () => {
    const { items } = await call([draft(), draft()].map((item) => ({ type: "save", item })));
    const remove = items.map(({ id, revision }) => ({ type: "delete", id, revision }));
    const restore = items.map((item) => ({ type: "save", item: { ...item, revision: null } }));
    expect((await call([remove[0], { ...remove[1], revision: randomUUID() }])).status).toBe(409);
    expect((await call()).items).toEqual(items);
    expect((await call(remove)).items).toEqual([]);
    expect((await call(restore)).items.map((row) => row.id)).toEqual(items.map((row) => row.id));
    expect((await call(remove)).status).toBe(409);
    expect((await call(restore)).status).toBe(409);
  });

  it("refuses unauthorized reads and writes and rejects invalid content", async () => {
    expect((await call(undefined, service)).status).toBe(403);
    expect((await call([{ type: "save", item: draft() }], service)).status).toBe(403);
    for (const invalid of [{ due: "2027-02-29" }, { title: " " }, { notes: 0 }, { steps: [{ title: "", done: false }] }]) {
      expect((await call([{ type: "save", item: { ...draft(), ...invalid } }])).status).toBe(400);
    }
    expect((await call()).items).toEqual([]);
  });

  it("preserves unreadable data on a write attempt", async () => {
    const file = join(dir, "todos.json");
    writeFileSync(file, "{}");
    await expect(call([{ type: "save", item: draft() }])).rejects.toThrow();
    expect(readFileSync(file, "utf8")).toBe("{}");
  });
});
