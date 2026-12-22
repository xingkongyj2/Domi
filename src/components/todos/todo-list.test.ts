import { describe, expect, it } from "vitest";
import type { Todo } from "../../../shared/todos";
import { calendarDays, completeTodo, inView, isChecked, newDraft, onDay, periodOf, reorder, streak, timeline, todoGroups, weekOf, type TodoView } from "./todo-list";
import { pendingReminders } from "./TodoReminders";

const days = calendarDays(new Date(2026, 11, 31, 23, 30).getTime());
function todo(id: string, patch: Partial<Todo> = {}): Todo {
  return { ...newDraft("open", "", days), title: id, id, revision: "v", createdAt: 0, completedAt: null, ...patch };
}

describe("to-do views", () => {
  it("uses the local calendar and includes the next seven dates across a year boundary", () => {
    expect(days).toEqual({ today: "2026-12-31", tomorrow: "2027-01-01", week: "2027-01-07" });
    const upcoming = (due: string | null) => inView(todo("task", { due }), "week", days);
    expect([null, days.today, days.tomorrow, days.week, "2027-01-08"].map(upcoming)).toEqual([false, false, true, true, false]);
  });

  it("keeps quick additions visible in the selected view and list", () => {
    for (const view of ["open", "today", "week", "important", "inbox"] as TodoView[]) {
      const group = view === "inbox" ? "" : "Work";
      const item = todo("task", newDraft(view, group, days));
      expect(inView(item, view, days)).toBe(true);
      expect(item.list).toBe(group);
      expect(inView({ ...item, completedAt: 1 }, view, days)).toBe(false);
    }
  });

  it("groups open items by date and sorts by priority or creation on request", () => {
    const items = [
      todo("undated", { important: true }), todo("today", { due: days.today }),
      todo("later", { due: days.week, createdAt: 2 }), todo("old", { due: "2026-10-10" }),
      todo("done", { completedAt: 1 }), todo("recent", { completedAt: 2 }),
    ];
    const groups = todoGroups(items, days, "open", "", "", "date");
    expect([...groups.keys()]).toEqual(["overdue", "today", "upcoming", "undated"]);
    expect(todoGroups(items, days, "open", "", "", "priority").get("open")?.[0].id).toBe("undated");
    expect(todoGroups(items, days, "open", "", "", "newest").get("open")?.[0].id).toBe("later");
    expect(todoGroups(items, days, "done", "", "", "date").get("done")?.map((item) => item.id)).toEqual(["recent", "done"]);
  });

  it("searches notes and subtasks within a list", () => {
    const items = [todo("first", { notes: "Review" }), todo("second", { list: "工作", steps: [{ title: "Review", done: false }] })];
    expect(todoGroups(items, days, "open", "", " review ", "date").get("undated")).toEqual(items);
    expect(todoGroups(items, days, "open", "工作", "review", "date").get("undated")).toEqual([items[1]]);
  });

  it("keeps unscheduled tasks in the inbox regardless of group, and all-day tasks in Today", () => {
    const inbox = todo("a", { list: "Work" });
    const allDay = todo("d", { due: days.today });
    const grouped = todo("b", { due: days.today, list: "Work", time: "12:30" });
    const habit = todo("c", { due: "2026-12-01", time: "12:00", checkIns: [] });
    const rows = [inbox, grouped, habit, allDay];
    expect(rows.filter((item) => inView(item, "inbox", days))).toEqual([inbox]);
    expect(rows.filter((item) => inView(item, "today", days))).toEqual([grouped, habit, allDay]);
    expect(timeline(rows, days.today, "").get("allDay")).toEqual([allDay]);
    expect(timeline(rows, days.today, "").get("noon")).toEqual([habit, grouped]);
    expect(timeline(rows, days.tomorrow, "").get("noon")).toEqual([habit]);
    expect(weekOf(days.today)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  });

  it("applies list visibility only to the checklist and preserves past calendar check-ins", () => {
    const habit = todo("daily", { ...newDraft("habits", "", days), important: true });
    const hidden = { ...habit, showInList: false };
    const ended = { ...habit, completedAt: 1, checkIns: [days.today] };
    expect(onDay(hidden, days.today)).toBe(true);
    expect(onDay({ ...hidden, due: days.tomorrow }, days.today)).toBe(false);
    expect(inView(hidden, "today", days)).toBe(false);
    expect(inView(ended, "done", days)).toBe(false);
    expect(onDay(ended, days.today)).toBe(true);
    for (const key of ["open", "inbox", "week", "important", "done", "overdue"] as const) {
      expect(inView(habit, key, days)).toBe(false);
    }
  });

  it("places each minute boundary into exactly one period", () => {
    expect([undefined, "00:00", "10:59", "11:00", "13:59", "14:00", "17:59", "18:00", "23:59"].map(periodOf))
      .toEqual(["allDay", "morning", "morning", "noon", "noon", "afternoon", "afternoon", "evening", "evening"]);
  });

  it("changes just one habit date without completing the habit and counts across New Year", () => {
    const habit = todo("habit", { due: "2026-12-29", checkIns: ["2026-12-29", "2026-12-30"] });
    expect(streak(habit.checkIns!, days.today)).toBe(2);
    const [change] = completeTodo(habit, days.today);
    if (change.type !== "save") throw new Error("Expected a saved habit");
    const saved = { ...habit, checkIns: change.item.checkIns };
    expect(change.item.completedAt).toBeNull();
    expect(isChecked(saved, days.today)).toBe(true);
    expect(isChecked(saved, days.tomorrow)).toBe(false);
    expect(streak(saved.checkIns!, days.tomorrow)).toBe(3);
    expect(completeTodo(saved, days.today)).toEqual([{ type: "save", item: habit }]);
    expect(onDay({ ...saved, completedAt: 42 }, days.today)).toBe(true);
    expect(onDay({ ...saved, completedAt: 42 }, days.tomorrow)).toBe(false);
  });

  it("resets subtasks for the next weekday without leaving two repeating items", () => {
    const task = todo("repeat", { due: "2027-01-01", repeat: "weekdays", time: "09:00", steps: [{ title: "Prep", done: true }] });
    const changes = completeTodo(task, days.tomorrow);
    expect(changes).toMatchObject([
      { type: "save", item: { id: task.id, completedAt: expect.any(Number), repeat: undefined } },
      { type: "save", item: { revision: null, completedAt: null, due: "2027-01-04", time: "09:00", repeat: "weekdays", steps: [{ done: false }] } },
    ]);
  });

  it("orders a dragged item and ignores unrelated drop targets", () => {
    const rows = [todo("a"), todo("b"), todo("c")];
    expect(reorder(rows, "a", "c")).toMatchObject([
      { item: { id: "b", order: 0 } }, { item: { id: "c", order: 1 } }, { item: { id: "a", order: 2 } },
    ]);
    expect(reorder(rows, "missing", "a")).toEqual([]);
  });

  it("matches local reminder minutes and skips already checked habits", () => {
    const task = todo("a", { time: "08:15", due: days.today });
    const habit = todo("b", { time: "08:15", due: "2026-01-01", checkIns: [days.today] });
    expect(pendingReminders([task, habit], new Date(2026, 11, 31, 8, 15))).toEqual([task]);
    expect(pendingReminders([task, habit], new Date(2027, 0, 1, 8, 15))).toEqual([habit]);
    expect(pendingReminders([task, habit], new Date(2027, 0, 1, 8, 16))).toEqual([]);
  });
});
