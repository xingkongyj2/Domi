import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { TODO_LIMITS, TODO_REPEATS, type Todo, type TodoChange, type TodoSnapshot } from "../../shared/todos.ts";
import { writeFileAtomic } from "../atomic.ts";
import { ownerOrAdmin } from "../request-auth.ts";
import { PASS, type RouteHandler } from "./table.ts";

const title = z.string().trim().min(1).max(TODO_LIMITS.title);
const timestamp = z.int().min(0).max(8_640_000_000_000_000);
const unique = (values: string[]) => new Set(values).size === values.length;
const groups = z.array(z.string().trim().min(1).max(TODO_LIMITS.list)).refine(unique);
const fields = z.strictObject({
  id: z.uuid(), revision: z.uuid(), createdAt: timestamp, completedAt: timestamp.nullable(),
  title, notes: z.string().max(TODO_LIMITS.notes), important: z.boolean(),
  list: z.string().trim().max(TODO_LIMITS.list), due: z.iso.date().nullable(),
  time: z.iso.time({ precision: -1 }).optional(),
  remind: z.boolean().optional(),
  repeat: z.enum(TODO_REPEATS).optional(),
  checkIns: z.array(z.iso.date()).refine(unique).optional(),
  showInList: z.boolean().optional(),
  order: z.int().nonnegative().optional(),
  steps: z.array(z.strictObject({ title, done: z.boolean() })).max(TODO_LIMITS.steps),
});
function scheduled({ time, repeat, checkIns, due, remind, showInList }: Pick<Todo, "time" | "repeat" | "checkIns" | "due" | "remind" | "showInList">) {
  if (remind && !time) return false;
  if (checkIns) return !!due && !repeat && checkIns.every((day) => day >= due);
  return showInList === undefined && (!!due || !(time || repeat));
}
const item = fields.refine(scheduled);
const saved = z.union([z.array(item), z.strictObject({ items: z.array(item), groups })]);
const changes = z.array(z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("save"), item: fields.extend({ revision: z.uuid().nullable() }).refine(scheduled) }),
  z.strictObject({ type: z.literal("groups"), before: groups, after: groups }),
  z.strictObject({ type: z.literal("delete"), id: z.uuid(), revision: z.uuid() }),
])).min(1);
const maxBytes = 8 * 1024 * 1024;

function readTodos(file: string): TodoSnapshot {
  let raw: string;
  try {
    raw = readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { items: [], groups: [] };
    throw error;
  }
  const data = saved.parse(JSON.parse(raw));
  const snapshot = Array.isArray(data) ? { items: data, groups: [] } : data;
  if (!unique(snapshot.items.map((row) => row.id))) throw new Error("Duplicate to-do IDs");
  return snapshot;
}

function applyChanges(snapshot: TodoSnapshot, batch: TodoChange[]) {
  const todos = new Map(snapshot.items.map((row) => [row.id, row]));
  let changedGroups = false;
  const seen = new Set<string>();
  for (const change of batch) {
    if (change.type === "groups") {
      if (changedGroups || JSON.stringify(snapshot.groups) !== JSON.stringify(change.before)) return false;
      snapshot.groups = change.after;
      changedGroups = true;
      continue;
    }
    const { id, revision } = change.type === "save" ? change.item : change;
    if (seen.has(id) || (todos.get(id)?.revision ?? null) !== revision) return false;
    seen.add(id);
    if (change.type === "delete") todos.delete(id);
    else todos.set(id, { ...change.item, revision: randomUUID() });
  }
  snapshot.items = [...todos.values()];
  return true;
}

export function createTodoRoutes(dataDir: string): RouteHandler {
  const file = join(dataDir, "todos.json");
  return async ({ req, res, url, path, method, auth, json, readBody }) => {
    if (path !== "/api/todos" || (method !== "GET" && method !== "POST")) return PASS;
    if (!ownerOrAdmin(auth)) return json(res, 403, { error: "Only the owner or an administrator can access to-dos" });
    res.setHeader("cache-control", "no-store");
    const batch = method === "POST" ? changes.safeParse(await readBody(req, maxBytes * 2)) : null;
    if (batch && !batch.success) return json(res, 400, { error: "Invalid to-do changes" });
    const todos = readTodos(file);
    if (method === "GET" && url.searchParams.has("reminders")) {
      return json(res, 200, { items: todos.items.filter((item) => item.remind && item.completedAt === null) });
    }
    if (batch && !applyChanges(todos, batch.data)) {
      return json(res, 409, { error: "To-do changed since it was opened" });
    }
    if (batch) {
      const data = JSON.stringify(todos.groups.length ? todos : todos.items);
      if (Buffer.byteLength(data) > maxBytes) return json(res, 413, { error: "To-do list is too large" });
      writeFileAtomic(file, data, { mode: 0o600 });
    }
    return json(res, 200, todos);
  };
}
