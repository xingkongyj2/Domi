import { describe, expect, it } from "vitest";
import type { Todo } from "../../../shared/todos";
import { calendarDays, inView, newDraft, todoGroups, type TodoView } from "./todo-list";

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
    for (const view of ["open", "today", "week", "important"] as TodoView[]) {
      const item = todo("task", newDraft(view, "Work", days));
      expect(inView(item, view, days)).toBe(true);
      expect(item.list).toBe("Work");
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
});
