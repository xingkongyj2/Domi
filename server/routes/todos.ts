import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { TODO_LIMITS, type Todo, type TodoChange } from "../../shared/todos.ts";
import { writeFileAtomic } from "../atomic.ts";
import { ownerOrAdmin } from "../request-auth.ts";
import { PASS, type RouteHandler } from "./table.ts";

const title = z.string().trim().min(1).max(TODO_LIMITS.title);
const timestamp = z.int().min(0).max(8_640_000_000_000_000);
const item = z.strictObject({
  id: z.uuid(), revision: z.uuid(), createdAt: timestamp, completedAt: timestamp.nullable(),
  title, notes: z.string().max(TODO_LIMITS.notes), important: z.boolean(),
  list: z.string().trim().max(TODO_LIMITS.list), due: z.iso.date().nullable(),
  steps: z.array(z.strictObject({ title, done: z.boolean() })).max(TODO_LIMITS.steps),
});
const changes = z.array(z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("save"), item: item.extend({ revision: z.uuid().nullable() }) }),
  z.strictObject({ type: z.literal("delete"), id: z.uuid(), revision: z.uuid() }),
])).min(1);
const maxBytes = 8 * 1024 * 1024;

function readTodos(file: string): Map<string, Todo> {
  let raw: string;
  try {
    raw = readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Map();
    throw error;
  }
  const rows = z.array(item).parse(JSON.parse(raw));
  const todos = new Map(rows.map((row) => [row.id, row]));
  if (rows.length !== todos.size) throw new Error("Duplicate to-do IDs");
  return todos;
}

function applyChanges(todos: Map<string, Todo>, batch: TodoChange[]) {
  const seen = new Set<string>();
  for (const change of batch) {
    const { id, revision } = change.type === "save" ? change.item : change;
    if (seen.has(id) || (todos.get(id)?.revision ?? null) !== revision) return false;
    seen.add(id);
    if (change.type === "delete") todos.delete(id);
    else todos.set(id, { ...change.item, revision: randomUUID() });
  }
  return true;
}

export function createTodoRoutes(dataDir: string): RouteHandler {
  const file = join(dataDir, "todos.json");
  return async ({ req, res, path, method, auth, json, readBody }) => {
    if (path !== "/api/todos" || (method !== "GET" && method !== "POST")) return PASS;
    if (!ownerOrAdmin(auth)) return json(res, 403, { error: "Only the owner or an administrator can access to-dos" });
    res.setHeader("cache-control", "no-store");
    const batch = method === "POST" ? changes.safeParse(await readBody(req, maxBytes * 2)) : null;
    if (batch && !batch.success) return json(res, 400, { error: "Invalid to-do changes" });
    const todos = readTodos(file);
    if (batch && !applyChanges(todos, batch.data)) {
      return json(res, 409, { error: "To-do changed since it was opened" });
    }
    const items = [...todos.values()];
    if (batch) {
      const data = JSON.stringify(items);
      if (Buffer.byteLength(data) > maxBytes) return json(res, 413, { error: "To-do list is too large" });
      writeFileAtomic(file, data, { mode: 0o600 });
    }
    return json(res, 200, { items });
  };
}
