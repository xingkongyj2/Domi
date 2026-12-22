import { randomUuid } from "@/lib/random-uuid";
import { addDays, startOfWeek, toLocalDateInput } from "@/lib/routine-calendar";
import type { Todo, TodoChange, TodoDraft } from "../../../shared/todos";

export const filters = ["open", "overdue", "week", "important", "done"] as const;
export type TodoView = "inbox" | "today" | typeof filters[number];
export type TodoSort = "date" | "newest" | "priority" | "manual";
export type TodoMode = "list" | "calendar";
export const periods = ["allDay", "morning", "noon", "afternoon", "evening"] as const;
export type Period = typeof periods[number];
export const startTimes: Record<Period, string | undefined> = {
  allDay: undefined, morning: "09:00", noon: "12:00", afternoon: "15:00", evening: "19:00",
};
export type TodoSectionKey = "overdue" | "today" | "upcoming" | "undated" | "done" | "open" | "habits" | "results";

export function calendarDays(now: number) {
  return { today: toLocalDateInput(now), tomorrow: toLocalDateInput(addDays(now, 1)), week: toLocalDateInput(addDays(now, 7)) };
}
export type Days = ReturnType<typeof calendarDays>;

export function localDay(day: string) {
  return new Date(`${day}T12:00`);
}

export function shiftDay(day: string, amount: number) {
  return toLocalDateInput(addDays(localDay(day).getTime(), amount));
}

export function weekOf(day: string) {
  const monday = startOfWeek(localDay(day).getTime());
  return Array.from({ length: 7 }, (_, index) => toLocalDateInput(addDays(monday, index)));
}

export function periodOf(time?: string): Period {
  if (!time) return "allDay";
  if (time < "11:00") return "morning";
  if (time < "14:00") return "noon";
  return time < "18:00" ? "afternoon" : "evening";
}

export function newDraft(view: TodoView | "habits", list: string, days: Days): TodoDraft {
  return {
    title: "", notes: "", list, steps: [], important: view === "important",
    due: view === "today" || view === "habits" ? days.today : view === "week" ? days.tomorrow : null,
    ...(view === "habits" && { checkIns: [] }),
  };
}

export function onDay(item: Todo, day: string) {
  if (!item.checkIns) return item.due === day;
  return !!item.due && item.due <= day && (item.completedAt === null || item.checkIns.includes(day));
}

export function isChecked(item: Todo, day: string) {
  return item.checkIns ? item.checkIns.includes(day) : item.completedAt !== null;
}

export function streak(records: string[], today: string) {
  const history = new Set(records);
  let day = history.has(today) ? today : shiftDay(today, -1);
  let count = 0;
  while (history.has(day)) {
    count++;
    day = shiftDay(day, -1);
  }
  return count;
}

export function inView(item: TodoDraft & { completedAt: number | null }, view: TodoView, days: Days) {
  if (item.checkIns) return view === "today" && item.showInList !== false && item.completedAt === null && !!item.due && item.due <= days.today;
  if (view === "done") return item.completedAt !== null;
  if (item.completedAt !== null) return false;
  switch (view) {
    case "inbox": return !item.due;
    case "open": return true;
    case "today": return item.due === days.today;
    case "overdue": return !!item.due && item.due < days.today;
    case "week": return !!item.due && item.due > days.today && item.due <= days.week;
    case "important": return item.important;
  }
}

export function matches(item: Todo, query: string) {
  const text = query.trim().toLowerCase();
  return !text || [item.title, item.notes, item.list, ...item.steps.map((step) => step.title)]
    .some((value) => value.toLowerCase().includes(text));
}

export function timeline(items: Todo[], day: string, query: string) {
  const groups = new Map<Period, Todo[]>(periods.map((period) => [period, []]));
  for (const item of items) {
    if (onDay(item, day) && matches(item, query)) groups.get(periodOf(item.time))!.push(item);
  }
  for (const rows of groups.values()) rows.sort((a, b) => (a.time ?? "").localeCompare(b.time ?? "") || Number(b.important) - Number(a.important));
  return groups;
}

export function todoGroups(items: Todo[], days: Days, view: TodoView, list: string, query: string, sort: TodoSort) {
  const rows = items.filter((item) => inView(item, view, days) && (!list || item.list === list) && matches(item, query));
  rows.sort((a, b) => {
    if (view === "done") return b.completedAt! - a.completedAt!;
    const newest = b.createdAt - a.createdAt;
    if (sort === "newest") return newest;
    if (sort === "manual") return (a.order ?? Infinity) - (b.order ?? Infinity) || newest;
    const priority = Number(b.important) - Number(a.important);
    const due = a.due && b.due ? a.due.localeCompare(b.due) : Number(!a.due) - Number(!b.due);
    const time = (a.time ?? "24").localeCompare(b.time ?? "24");
    return (sort === "priority" ? priority || due || time : due || time || priority) || newest;
  });
  const groups = new Map<TodoSectionKey, Todo[]>();
  function section(item: Todo): TodoSectionKey {
    if (view === "done") return "done";
    if (item.checkIns) return "habits";
    if (sort !== "date") return "open";
    if (!item.due) return "undated";
    if (item.due < days.today) return "overdue";
    return item.due === days.today ? "today" : "upcoming";
  }
  for (const item of rows) {
    const key = section(item);
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  const habits = groups.get("habits");
  if (habits) {
    groups.delete("habits");
    groups.set("habits", habits.sort((a, b) => (a.time ?? "24").localeCompare(b.time ?? "24")));
  }
  return groups;
}

export function createTodo(draft: TodoDraft): TodoChange {
  return { type: "save", item: { ...draft, id: randomUuid(), revision: null, createdAt: Date.now(), completedAt: null } };
}

export function completeTodo(item: Todo, day: string): TodoChange[] {
  if (item.checkIns) {
    const checkIns = isChecked(item, day) ? item.checkIns.filter((date) => date !== day) : [...item.checkIns, day].sort();
    return [{ type: "save", item: { ...item, checkIns } }];
  }
  const completedAt = item.completedAt === null ? Date.now() : null;
  const result: TodoChange[] = [{ type: "save", item: { ...item, completedAt, repeat: undefined } }];
  if (item.repeat && item.due && completedAt !== null) {
    let due = shiftDay(item.due, item.repeat === "weekly" ? 7 : 1);
    if (item.repeat === "weekdays") {
      while ([0, 6].includes(localDay(due).getDay())) due = shiftDay(due, 1);
    }
    if (due.length === 10 && due > item.due) result.push(createTodo({ ...item, due, steps: item.steps.map((step) => ({ ...step, done: false })) }));
  }
  return result;
}

export function reorder(rows: Todo[], source: string, target: string): TodoChange[] {
  const from = rows.findIndex((item) => item.id === source);
  const to = rows.findIndex((item) => item.id === target);
  if (from < 0 || to < 0 || from === to) return [];
  const next = rows.slice();
  next.splice(from, 1);
  next.splice(to, 0, rows[from]);
  return next.flatMap<TodoChange>((item, order) => item.order === order ? [] : [{ type: "save", item: { ...item, order } }]);
}
