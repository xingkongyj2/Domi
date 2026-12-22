import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, snapshotArrays } from "@/state/api";
import type { Todo, TodoChange, TodoSnapshot } from "../../../shared/todos";
import type { LocaleKey } from "@/locales";
import { syncTodoReminders } from "./TodoReminders";

type Notice = { message: LocaleKey; undo: TodoChange[] };
type Failure = "todos.conflict" | "todos.full" | "todos.writeError";

function undoChanges(changes: TodoChange[], before: Todo[], after: Todo[]): TodoChange[] {
  const previous = new Map(before.map((item) => [item.id, item]));
  const revisions = new Map(after.map((item) => [item.id, item.revision]));
  return changes.map((change) => {
    if (change.type === "groups") return { type: "groups", before: change.after, after: change.before };
    const id = change.type === "save" ? change.item.id : change.id;
    const item = previous.get(id);
    if (!item) return { type: "delete", id, revision: revisions.get(id)! };
    return { type: "save", item: { ...item, revision: revisions.get(id) ?? null } };
  });
}

async function request(options: RequestInit) {
  const result = await api<TodoSnapshot>("/api/todos", { ...options, timeoutMs: 15_000 });
  return snapshotArrays({ ...result, groups: result.groups ?? [] }, "items", "groups");
}

export function useTodos() {
  const [snapshot, setSnapshot] = useState<TodoSnapshot>();
  const items = snapshot?.items;
  const [loadFailed, setLoadFailed] = useState(false);
  const [failure, setFailure] = useState<Failure>();
  const [notice, setNotice] = useState<Notice>();
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);
  const reading = useRef<AbortController | null>(null);

  const reload = useCallback(() => {
    if (writing.current) return;
    reading.current?.abort();
    const controller = new AbortController();
    reading.current = controller;
    setLoadFailed(false);
    void request({ signal: controller.signal }).then((rows) => {
      if (!controller.signal.aborted) {
        setSnapshot(rows);
        syncTodoReminders(rows.items);
      }
    }, () => {
      if (!controller.signal.aborted) setLoadFailed(true);
    });
  }, []);

  useEffect(() => {
    reload();
    window.addEventListener("focus", reload);
    return () => {
      reading.current?.abort();
      window.removeEventListener("focus", reload);
    };
  }, [reload]);

  useEffect(() => {
    if (!notice || saving || failure) return;
    const timer = setTimeout(() => setNotice(undefined), 8000);
    return () => clearTimeout(timer);
  }, [notice, saving, failure]);

  async function commit(changes: TodoChange[], message?: LocaleKey, animation?: Promise<unknown>) {
    if (writing.current || !items) return false;
    writing.current = true;
    reading.current?.abort();
    setSaving(true);
    setFailure(undefined);
    try {
      const rows = await request({ method: "POST", body: JSON.stringify(changes) });
      await animation;
      setSnapshot(rows);
      syncTodoReminders(rows.items);
      setLoadFailed(false);
      setNotice(message ? { message, undo: undoChanges(changes, items, rows.items) } : undefined);
      return true;
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setFailure(status === 409 ? "todos.conflict" : status === 413 ? "todos.full" : "todos.writeError");
      if (status === 409) setNotice(undefined);
      return false;
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  return {
    items, groups: snapshot?.groups, loadFailed, reload, saving, failure, notice, commit,
    dismissError: () => setFailure(undefined),
    dismissNotice: () => setNotice(undefined),
  };
}
