import { addDays, toLocalDateInput } from "@/lib/routine-calendar";
import type { Todo, TodoDraft } from "../../../shared/todos";

export const views = ["open", "today", "week", "important", "done"] as const;
export type TodoView = typeof views[number];
export type TodoSort = "date" | "newest" | "priority";
type Section = "overdue" | "today" | "upcoming" | "undated" | "done" | "open";

export function calendarDays(now: number) {
  return { today: toLocalDateInput(now), tomorrow: toLocalDateInput(addDays(now, 1)), week: toLocalDateInput(addDays(now, 7)) };
}
export type Days = ReturnType<typeof calendarDays>;

export function newDraft(view: TodoView, list: string, days: Days): TodoDraft {
  return {
    title: "", notes: "", list, steps: [], important: view === "important",
    due: view === "today" ? days.today : view === "week" ? days.tomorrow : null,
  };
}

export function inView(item: TodoDraft & { completedAt: number | null }, view: TodoView, days: Days) {
  if (view === "done") return item.completedAt !== null;
  if (item.completedAt !== null) return false;
  switch (view) {
    case "open": return true;
    case "today": return item.due === days.today;
    case "week": return !!item.due && item.due > days.today && item.due <= days.week;
    case "important": return item.important;
  }
}

export function todoGroups(items: Todo[], days: Days, view: TodoView, list: string, query: string, sort: TodoSort) {
  const text = query.trim().toLowerCase();
  const matches = items.filter((item) => {
    if (!inView(item, view, days) || (list && list !== item.list)) return false;
    return !text || [item.title, item.notes, item.list, ...item.steps.map((step) => step.title)]
      .some((value) => value.toLowerCase().includes(text));
  });
  matches.sort((a, b) => {
    if (view === "done") return b.completedAt! - a.completedAt!;
    const newest = b.createdAt - a.createdAt;
    if (sort === "newest") return newest;
    const priority = Number(b.important) - Number(a.important);
    const due = a.due && b.due ? a.due.localeCompare(b.due) : Number(!a.due) - Number(!b.due);
    return (sort === "priority" ? priority || due : due || priority) || newest;
  });
  const groups = new Map<Section, Todo[]>();
  function section(item: Todo): Section {
    if (view === "done") return "done";
    if (sort !== "date") return "open";
    if (!item.due) return "undated";
    if (item.due < days.today) return "overdue";
    return item.due === days.today ? "today" : "upcoming";
  }
  for (const item of matches) {
    const key = section(item);
    const rows = groups.get(key) ?? [];
    rows.push(item);
    groups.set(key, rows);
  }
  return groups;
}
