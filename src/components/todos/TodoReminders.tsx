import { Bell, X } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import { isOwnerOrAdmin, peekInitialSession } from "@/lib/session";
import { api } from "@/state/api";
import type { Todo } from "../../../shared/todos";

type Reminder = Pick<Todo, "id" | "title" | "time" | "due" | "checkIns">;
const listeners = new Set<(items: Reminder[]) => void>();

export function syncTodoReminders(items: Todo[]) {
  const active = items.filter((item) => item.remind && item.completedAt === null);
  for (const listener of listeners) listener(active);
}

export function pendingReminders(items: Reminder[], now: Date) {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString();
  const day = local.slice(0, 10);
  const time = local.slice(11, 16);
  return items.filter((item) => item.time === time && item.due && (item.checkIns
    ? item.due <= day && !item.checkIns.includes(day)
    : item.due === day));
}

export function TodoReminders() {
  const [notices, setNotices] = useState<Reminder[]>([]);
  useEffect(() => {
    if (!isOwnerOrAdmin(peekInitialSession())) return;
    let scheduled: Reminder[] = [];
    let request: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let minute = -1;
    const shown = new Set<string>();
    function check() {
      clearTimeout(timer);
      const now = new Date();
      const current = Math.floor(now.getTime() / 60_000);
      if (minute !== current) {
        minute = current;
        shown.clear();
      }
      const due = pendingReminders(scheduled, now).filter((item) => !shown.has(item.id));
      if (due.length) {
        for (const item of due) shown.add(item.id);
        setNotices((existing) => [...existing.filter((item) => !due.some((next) => next.id === item.id)), ...due]);
      }
      timer = setTimeout(check, 60_000 - now.getTime() % 60_000);
    }
    function sync(items: Reminder[]) {
      request?.abort();
      scheduled = items;
      setNotices((existing) => existing.filter((notice) => items.some((item) =>
        item.id === notice.id && item.time === notice.time && item.due === notice.due && item.checkIns?.length === notice.checkIns?.length)));
      check();
    }
    function load() {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      void api<{ items: Todo[] }>("/api/todos?reminders", { signal, background: true, timeoutMs: 15_000 }).then((data) => {
        if (!signal.aborted && Array.isArray(data.items)) sync(data.items.filter((item) => item.remind && item.completedAt === null));
      }).catch(() => {});
    }
    listeners.add(sync);
    window.addEventListener("focus", load);
    load();
    return () => {
      listeners.delete(sync);
      window.removeEventListener("focus", load);
      request?.abort();
      clearTimeout(timer);
    };
  }, []);
  if (!notices.length) return null;
  return <div role="status" className="popover-surface fixed inset-e-4 bottom-24 z-50 max-h-60 w-80 max-w-[calc(100%-2rem)] overflow-y-auto rounded-xl p-2 text-[13px] text-ink animate-pop-in motion-reduce:animate-none">
    {notices.map(({ id, title, time }) => <div key={id} className="flex items-center gap-2 ps-2">
      <Bell size={16} aria-label={t("todos.reminder")} />
      <span className="tabular-nums text-ink-secondary">{time}</span>
      <bdi className="min-w-0 flex-1 truncate" title={title}>{title}</bdi>
      <button type="button" className="ui-icon-button shrink-0" aria-label={t("common.close")}
        onClick={() => setNotices((entries) => entries.filter((entry) => entry.id !== id))}><X size={16} aria-hidden="true" /></button>
    </div>)}
  </div>;
}
