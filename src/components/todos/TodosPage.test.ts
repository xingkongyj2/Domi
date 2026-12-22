// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import { api } from "@/state/api";
import type { Todo, TodoSnapshot } from "../../../shared/todos";
import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import { calendarDays, newDraft } from "./todo-list";
import { TodosPage } from "./TodosPage";

vi.mock("@/state/api", () => ({
  api: vi.fn(),
  snapshotArrays: (value: TodoSnapshot) => value,
  ApiError: class extends Error {},
}));

let root: Root;
let container: HTMLDivElement;
const days = calendarDays(Date.now());
const task = (title: string, patch: Partial<Todo> = {}): Todo => ({
  ...newDraft("inbox", "", days), id: title, title, createdAt: 0, completedAt: null, revision: "1", ...patch,
});
const sample = [
  task("Inbox item"),
  task("Grouped item", { list: "Work", due: days.today, time: "12:00" }),
  task("Read", { due: days.today, time: "19:00", checkIns: [] }),
];
async function open() {
  await act(async () => root.render(createElement(TodosPage)));
}
async function reopen() {
  act(() => root.unmount());
  root = createRoot(container);
  await open();
}
function button(name: string) {
  const result = [...container.querySelectorAll("button")].find((btn) =>
    btn.getAttribute("aria-label") === name || btn.textContent.trim() === name);
  if (!result) throw new Error(`Missing button ${name}`);
  return result;
}
const click = (name: string) => act(async () => button(name).click());
function dialogButton(name: string) {
  const result = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find((btn) =>
    btn.getAttribute("aria-label") === name || btn.textContent?.trim() === name);
  if (!result) throw new Error(`Missing editor button ${name}`);
  return result;
}
const edit = (name: string) => act(async () => dialogButton(name).click());

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  localStorage.removeItem("domi.todos.view");
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  vi.mocked(api).mockResolvedValue({ items: sample, groups: ["Work"] });
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  localStorage.removeItem("domi.todos.view");
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("opens the inbox first, remembers the mode but resets the calendar to today", async () => {
  await open();
  expect(button(t("todos.inbox")).getAttribute("aria-pressed")).toBe("true");
  expect(container.textContent).toContain("Inbox item");
  expect(container.textContent).not.toContain("Grouped item");
  await click(t("todos.calendar"));
  expect(container.querySelectorAll(".todo-period")).toHaveLength(5);
  expect(container.querySelector(".todo-now")).not.toBeNull();
  expect(container.querySelectorAll(".todo-period")[2].textContent).toContain("Grouped item");
  expect(container.querySelectorAll(".todo-period")[4].textContent).toContain("Read");
  await click(t("todos.nextWeek"));
  expect(container.querySelector(".todo-now")).toBeNull();
  await reopen();
  expect(button(t("todos.calendar")).getAttribute("aria-pressed")).toBe("true");
  expect(container.querySelector(".todo-now")).not.toBeNull();
  await click(t("todos.calendar"));
  expect(button(t("todos.calendar")).getAttribute("aria-pressed")).toBe("false");
  expect(container.querySelector(".todo-week")).toBeNull();
  await click(t("todos.habits"));
  await reopen();
  expect(button(t("todos.inbox")).getAttribute("aria-pressed")).toBe("true");
});

it("keeps both module mascots in place and shows which view is active", async () => {
  await open();
  const list = button(t("todos.list"));
  const habits = button(t("todos.habits"));
  expect(list.querySelector("[data-tuanzi-variant]")?.getAttribute("data-tuanzi-variant")).toBe(TUANZI_PRESETS.travel);
  expect(habits.querySelector("[data-tuanzi-variant]")?.getAttribute("data-tuanzi-variant")).toBe(TUANZI_PRESETS.habits);
  expect(container.querySelector(".todo-section")).toBeNull();
  expect(button(t("todos.inbox")).querySelector('svg.lucide-inbox[aria-hidden="true"]')).not.toBeNull();
  expect(button(t("todos.today")).querySelector('svg.lucide-sun[aria-hidden="true"]')).not.toBeNull();
  expect(button(t("todos.calendar")).getAttribute("aria-pressed")).toBe("false");
  await click(t("todos.today"));
  expect(list.getAttribute("aria-pressed")).toBe("true");
  await click(t("todos.habits"));
  expect(list.getAttribute("aria-pressed")).toBe("false");
  expect(habits.getAttribute("aria-pressed")).toBe("true");
  await click(t("todos.calendar"));
  expect(button(t("todos.calendar")).getAttribute("aria-pressed")).toBe("true");
  expect(habits.getAttribute("aria-pressed")).toBe("false");
  expect(container.querySelectorAll(".todo-period-marker [data-tuanzi-variant]")).toHaveLength(5);
  await click(t("todos.list"));
  expect(list.getAttribute("aria-pressed")).toBe("true");
  expect(container.querySelector(".todo-week")).toBeNull();
  expect(localStorage.getItem("domi.todos.view")).toBe("list");
});

it("previews nonempty notes in every view and opens the original text for editing", async () => {
  const notes = "第一行\n第二行\n第三行";
  vi.mocked(api).mockResolvedValue({ items: [
    { ...sample[0], notes }, task("Empty", { notes: "   \n " }),
    { ...sample[1], notes }, { ...sample[2], notes: "打卡备注" },
  ], groups: [] });
  await open();
  const previews = () => Array.from(container.querySelectorAll(".todo-notes-preview"), (node) => node.textContent);
  expect(previews()).toEqual([notes]);
  await act(async () => container.querySelector<HTMLElement>(".todo-notes-preview")!.click());
  expect(document.querySelector("textarea")?.value).toBe(notes);
  await edit(t("common.cancel"));
  await click(t("todos.today"));
  expect(previews()).toEqual([notes, "打卡备注"]);
  await click(t("todos.calendar"));
  expect(previews()).toEqual([notes, "打卡备注"]);
  await click(t("todos.habits"));
  expect(previews()).toEqual(["打卡备注"]);
});

it("opens a compact editor, reveals one property at a time and retains the selected schedule", async () => {
  await open();
  await click(t("todos.openItem", { title: "Inbox item" }));
  const dialog = document.querySelector('[role="dialog"]')!;
  expect(dialog.getAttribute("aria-label")).toBe(t("todos.edit"));
  expect(dialog.querySelector("[data-tuanzi-variant]")?.getAttribute("data-tuanzi-variant")).toBe(TUANZI_PRESETS.travel);
  expect(dialog.querySelector("input[type=date]")).toBeNull();
  await edit(t("todos.setDay"));
  expect(dialog.querySelector("input[type=date]")).not.toBeNull();
  await edit(t("todos.tomorrow"));
  expect(dialog.querySelector("[data-tuanzi-variant]")?.getAttribute("data-tuanzi-variant")).toBe(TUANZI_PRESETS.sun);
  await edit(t("todos.time"));
  expect(dialog.querySelector("input[type=time]")).not.toBeNull();
  await edit(t("todos.repeat"));
  expect(dialog.querySelector("input[type=time]")).toBeNull();
  await edit(t("todos.weekdays"));
  await edit(t("todos.groups"));
  await edit("Work");
  await edit(t("todos.addStep"));
  expect(dialog.querySelectorAll(".todo-step")).toHaveLength(1);
  await edit(t("common.save"));
  expect(JSON.parse(vi.mocked(api).mock.calls.at(-1)![1]!.body as string)).toEqual([
    { type: "save", item: { ...sample[0], due: days.tomorrow, repeat: "weekdays", list: "Work" } },
  ]);
});

it("keeps quick entry inline and opens the full editor from the primary action", async () => {
  await open();
  await click(t("todos.add"));
  expect(container.querySelector(".todo-quick")).not.toBeNull();
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  await click(t("common.cancel"));
  await click(t("todos.new"));
  expect(container.querySelector(".todo-quick")).toBeNull();
  const dialog = document.querySelector('[role="dialog"]')!;
  expect(dialog.getAttribute("aria-label")).toBe(t("todos.new"));
  expect(dialog.querySelector("input")).toBe(document.activeElement);
  expect(dialogButton(t("common.add")).disabled).toBe(true);
  await edit(t("todos.groups"));
  const escape = () => act(() => {
    dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  });
  escape();
  expect(dialogButton(t("todos.groups")).getAttribute("aria-expanded")).toBe("false");
  escape();
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});

it("keeps date navigation and creation available on empty days, without a timeline or zero progress", async () => {
  vi.mocked(api).mockResolvedValue({ items: [sample[0], task("Later", { due: days.tomorrow })], groups: [] });
  await open();
  await click(t("todos.today"));
  expect(container.querySelector(".todo-rest")?.textContent).toContain(t("todos.empty.today"));
  await click(t("todos.calendar"));
  expect(container.querySelectorAll(".todo-day")).toHaveLength(7);
  expect(container.querySelector(".todo-rest")?.textContent).toContain(t("todos.dayOff"));
  expect(container.querySelector(".todo-timeline, .todo-now, .todo-period, .todo-day-progress")).toBeNull();
  expect(button(t("common.add")).disabled).toBe(false);
  await click(t("todos.searchCalendar"));
  const input = container.querySelector<HTMLInputElement>('input[type="search"]')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "missing");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(container.querySelector(".todo-rest")).toBeNull();
  expect(container.textContent).toContain(t("todos.noEvents"));
});

it("gives the all-done stamp only for active habits that have started", async () => {
  const checked = { ...sample[2], checkIns: [days.today] };
  const later = task("Later", { due: days.tomorrow, checkIns: [] });
  const ended = task("Ended", { due: days.today, checkIns: [], completedAt: 1 });
  vi.mocked(api).mockResolvedValue({ items: [later, ended], groups: [] });
  await open();
  await click(t("todos.habits"));
  expect(container.querySelector(".todo-habit-status")?.textContent).toBe("");
  vi.mocked(api).mockResolvedValue({ items: [checked, later, ended], groups: [] });
  await reopen();
  await click(t("todos.habits"));
  expect(container.querySelector(".todo-stamp")?.textContent).toBe(t("todos.allChecked"));
  await click(t("todos.archiveList"));
  expect(container.querySelector(".todo-stamp")).toBeNull();
});

it("shares check-ins with the calendar and undoes against the latest revision", async () => {
  await open();
  await click(t("todos.habits"));
  expect(container.querySelector(".todo-habit-status")?.textContent).toBe(t("todos.habitsLeft", { count: 1 }));
  const checked = { ...sample[2], revision: "2", checkIns: [days.today] };
  vi.mocked(api).mockResolvedValueOnce({ items: [checked], groups: [] });
  await act(async () => container.querySelector<HTMLButtonElement>(".todo-check-in")!.click());
  expect(container.querySelector(".todo-stamp")?.textContent).toBe(t("todos.allChecked"));
  expect(JSON.parse(vi.mocked(api).mock.calls.at(-1)![1]!.body as string)).toEqual([
    { type: "save", item: { ...checked, revision: "1" } },
  ]);
  await click(t("todos.calendar"));
  expect(container.querySelector(".todo-check-in")?.getAttribute("aria-pressed")).toBe("true");
  await click(t("common.undo"));
  expect(JSON.parse(vi.mocked(api).mock.calls.at(-1)![1]!.body as string)).toEqual([
    { type: "save", item: { ...sample[2], revision: "2" } },
  ]);
  expect(container.querySelector(".todo-check-in")?.getAttribute("aria-pressed")).toBe("false");
});

it("opens the same complete day from both modules and returns to the originating view", async () => {
  vi.mocked(api).mockResolvedValue({ items: [...sample,
    task("No date", { list: "Work" }),
    task("Today", { due: days.today }),
    task("Off list", { due: days.today, checkIns: [], showInList: false }),
    task("Finished", { due: days.today, completedAt: 1 }),
    task("Ended", { due: days.today, checkIns: [], completedAt: 1 }),
  ], groups: ["Work"] });
  await open();
  const titles = () => Array.from(container.querySelectorAll("[data-todo-id]"), (el) => el.getAttribute("data-todo-id"));
  expect(titles().sort()).toEqual(["Inbox item", "No date"]);
  await click(t("todos.today"));
  expect(titles().sort()).toEqual(["Grouped item", "Read", "Today"]);
  await click(t("todos.calendar"));
  const day = ["Finished", "Grouped item", "Off list", "Read", "Today"];
  expect(titles().sort()).toEqual(day);
  expect(container.querySelector(".todo-day-progress")?.textContent).toBe(t("todos.progress", { count: 1, total: 5 }));
  await click(t("todos.nextWeek"));
  await click(t("todos.habits"));
  expect(button(t("todos.calendar")).getAttribute("aria-pressed")).toBe("false");
  expect(container.querySelector(".todo-week")).toBeNull();
  expect(titles().sort()).toEqual(["Off list", "Read"]);
  await click(t("todos.archiveList"));
  expect(titles()).toEqual(["Ended"]);
  await click(t("todos.calendar"));
  expect(titles().sort()).toEqual(day);
  expect(container.querySelector(".todo-now")).not.toBeNull();
  await click(t("todos.calendar"));
  expect(titles()).toEqual(["Ended"]);
  await click(t("todos.list"));
  expect(container.querySelector(".todo-week")).toBeNull();
  expect(titles().sort()).toEqual(["Grouped item", "Read", "Today"]);
});

it("searches calendar events of both kinds without losing the selected day", async () => {
  await open();
  await click(t("todos.calendar"));
  await click(t("todos.searchCalendar"));
  const input = container.querySelector<HTMLInputElement>('input[type="search"]')!;
  function search(value: string) {
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  search("Read");
  expect(container.querySelectorAll("[data-todo-id]")).toHaveLength(1);
  expect(container.querySelector(".todo-period .todo-check-in")).not.toBeNull();
  search("Grouped");
  expect(container.querySelectorAll("[data-todo-id]")).toHaveLength(1);
  expect(container.querySelector(".todo-period [data-todo-id]")?.getAttribute("data-todo-id")).toBe("Grouped item");
  expect(container.querySelector(".todo-now")).not.toBeNull();
});

it("still switches modes when the browser blocks preference storage", async () => {
  const storage = localStorage;
  vi.stubGlobal("localStorage", {
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
    removeItem: storage.removeItem.bind(storage),
  });
  await open();
  expect(button(t("todos.inbox")).getAttribute("aria-pressed")).toBe("true");
  await click(t("todos.calendar"));
  expect(container.querySelector(".todo-week")).not.toBeNull();
});
