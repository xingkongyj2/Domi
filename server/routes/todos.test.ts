import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TodoSnapshot } from "../../shared/todos.ts";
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

async function call(body?: unknown, auth = owner, query = "") {
  const url = new URL(`http://localhost/api/todos${query}`);
  const json = vi.fn<(response: ServerResponse, code: number, result: unknown) => void>();
  const res = { setHeader: vi.fn() } as unknown as ServerResponse;
  await createTodoRoutes(dir)({
    path: url.pathname, url, auth, req: {} as IncomingMessage, res,
    method: body === undefined ? "GET" : "POST", readBody: async () => body, json,
  });
  const [, status, result] = json.mock.calls[0]!;
  const snapshot = result as TodoSnapshot;
  return { status, items: snapshot.items, groups: snapshot.groups };
}

describe("workspace to-dos", () => {
  it("persists edits, completion and reopening across route instances", async () => {
    expect(await call()).toEqual({ status: 200, items: [], groups: [] });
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

  it("keeps legacy rows and empty groups, and rejects stale group changes atomically", async () => {
    const item = { ...draft(), revision: randomUUID(), title: "Legacy" };
    writeFileSync(join(dir, "todos.json"), JSON.stringify([item]));
    expect(await call()).toEqual({ status: 200, items: [item], groups: [] });
    await call([{ type: "groups", before: [], after: ["Work", "Personal"] }]);
    const snapshot = await call();
    expect(snapshot.groups).toEqual(["Work", "Personal"]);
    const renamed = { type: "save", item: { ...item, list: "Projects" } };
    expect((await call([renamed, { type: "groups", before: ["Work"], after: ["Projects"] }])).status).toBe(409);
    expect(await call()).toEqual(snapshot);
    await call([renamed, { type: "groups", before: snapshot.groups, after: ["Projects", "Personal"] }]);
    expect(await call()).toMatchObject({ groups: ["Projects", "Personal"], items: [{ list: "Projects", title: "Legacy" }] });
  });

  it("persists local times and daily history and limits reminders to enabled open items", async () => {
    const habit = { ...draft(), time: "09:05", checkIns: ["2028-02-29", "2028-03-01"], remind: true, showInList: false };
    const repeating = { ...draft(), time: "16:00", repeat: "weekdays", order: 3 };
    const closed = { ...draft(), time: "09:05", remind: true, completedAt: 2 };
    const rows = await call([habit, repeating, closed].map((item) => ({ type: "save", item })));
    expect(rows.status).toBe(200);
    expect(await call()).toEqual(rows);
    expect((await call(undefined, owner, "?reminders")).items).toEqual([rows.items[0]]);
    expect((await call(undefined, service, "?reminders")).status).toBe(403);
  });

  it("rejects invalid times, duplicate check-ins, invalid schedule combinations and duplicate groups", async () => {
    for (const invalid of [
      { time: "24:00" }, { time: "09:10:00" }, { time: "12:00", due: null }, { remind: true },
      { checkIns: [], due: null }, { checkIns: ["2028-02-28"] }, { checkIns: ["2028-02-29", "2028-02-29"] },
      { repeat: "weekly", checkIns: [] }, { repeat: "annual" }, { order: -1 }, { showInList: false },
    ]) expect((await call([{ type: "save", item: { ...draft(), ...invalid } }])).status).toBe(400);
    expect((await call([{ type: "groups", before: [], after: ["Home", " Home "] }])).status).toBe(400);
    expect((await call()).items).toEqual([]);
  });
});
