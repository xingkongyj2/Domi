// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import type { Action, Bot, Task } from "@/state/store";
import { newChatThreadId } from "@/state/new-chat";

const dispatch = vi.hoisted(() => vi.fn());
const store = vi.hoisted(() => ({ state: { bots: [] as unknown[], newChat: null } }));
vi.mock("@/state/store-select", () => ({ useStoreDispatch: () => dispatch, useStoreSelector: (select: (state: unknown) => unknown) => select(store.state) }));

import { HeaderThreadTabs } from "./HeaderThreadTabs";
import { clearClosedThreadTabs, closedThreadTabsFor } from "./thread-tabs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const task = (threadId: string, title: string, at: number, extra: Partial<Task> = {}): Task => ({ threadId, title, createdAt: at, lastThreadOrderAt: at, ...extra });
const kiwi = (tasks: Task[], threadId: string): Bot => ({ id: "kiwi", name: "Kiwi", threadId, mainThreadId: "main", tasks, messages: [] } as unknown as Bot);
const FIVE = [
  task("main", "Weekly sales", 5, { busy: true }), task("launch", "Launch plan", 1, { pinned: true }),
  task("invoice", "Invoice for Acme", 4), task("trip", "Berlin trip", 3), task("notes", "Call notes", 2),
];

let root: Root | null = null;
const render = (bot: Bot) => {
  root ??= createRoot(document.body.appendChild(document.createElement("div")));
  act(() => root!.render(createElement(HeaderThreadTabs, { bot })));
};
const tabs = () => [...document.querySelectorAll<HTMLElement>('[role="tab"]')];
const tab = (title: string) => tabs().find((element) => element.textContent?.includes(title))!;
const closeOf = (title: string) => tab(title).querySelector<HTMLButtonElement>("button")!;
const sent = () => dispatch.mock.calls.map(([action]) => action as Action);

beforeEach(() => { dispatch.mockClear(); clearClosedThreadTabs(); });
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; clearClosedThreadTabs(); });

describe("thread tab strip", () => {
  it("shows a single non-closable tab and the new thread button by default", () => {
    render(kiwi([task("main", "Only", 1)], "main"));
    expect(document.querySelector("[data-thread-tabs]")).not.toBeNull();
    expect(tabs().map((element) => element.getAttribute("data-tab-id"))).toEqual(["main"]);
    expect(tab("Only").getAttribute("aria-selected")).toBe("true");
    expect(closeOf("Only")).toBeNull();
    act(() => document.querySelector<HTMLButtonElement>("[data-thread-tabs-new]")!.click());
    expect(sent()).toEqual([{ type: "newTask", botId: "kiwi" }]);
  });

  it("shows a brand-new bot's open thread as a tab before it has a thread row", () => {
    render(kiwi([], "main"));
    expect(tabs().map((element) => element.getAttribute("data-tab-id"))).toEqual(["main"]);
    expect(tab(t("task.untitledChat")).getAttribute("aria-selected")).toBe("true");
    expect(document.querySelector("[data-thread-tabs-new]")).not.toBeNull();
  });

  it("lists pinned threads first, then by creation time, with the open one selected", () => {
    render(kiwi(FIVE, "launch"));
    expect(tabs().map((element) => element.querySelector("[data-tab-label]")?.textContent)).toEqual(["Launch plan", "Call notes", "Berlin trip", "Invoice for Acme", "Weekly sales"]);
    expect(tab("Launch plan").getAttribute("aria-selected")).toBe("true");
    expect(tab("Weekly sales").querySelector(`[aria-label="${t("chat.activity.working")}"]`)).not.toBeNull();
    expect(tab("Launch plan").querySelector(`[aria-label="${t("task.pinned")}"]`)).not.toBeNull();
    expect(closeOf("Weekly sales"), "no close on the main or a running thread").toBeNull();
  });

  it("keeps the same titles in place during a switch and replaces the whole row when changing assistants", () => {
    const first = kiwi(FIVE, "launch");
    const second = { ...kiwi([task("a", "A", 1), task("b", "B", 2)], "b"), id: "miso", name: "Miso" };
    render(first);
    const original = tabs();
    render({ ...first, switchingTo: "trip" });
    expect(tab("Berlin trip").getAttribute("aria-selected")).toBe("true");
    render(kiwi(FIVE, "trip"));
    expect(tab("Berlin trip").getAttribute("aria-selected")).toBe("true");
    expect(tabs()).toHaveLength(original.length);
    tabs().forEach((element, index) => expect(element).toBe(original[index]));

    render(second);
    expect(tabs().map((element) => element.title)).toEqual(["A", "B"]);
    expect(tab("B").getAttribute("aria-selected")).toBe("true");
    render(first);
    expect(tabs().map((element) => element.title)).toEqual(original.map((element) => element.title));
  });

  it("closes a tab locally with ✕ without archiving or deleting, and gives Undo", () => {
    render(kiwi(FIVE, "launch"));
    act(() => closeOf("Berlin trip").click());
    expect(sent()).toEqual([]);
    expect(closedThreadTabsFor("kiwi").has("trip")).toBe(true);
    const undo = [...document.querySelectorAll("button")].find((button) => button.textContent === t("common.undo"))!;
    act(() => undo.click());
    expect(closedThreadTabsFor("kiwi").has("trip")).toBe(false);
    expect(sent()).toEqual([]);
  });

  it("moves to the neighbouring tab when the open one is closed without archiving it", () => {
    render(kiwi(FIVE, "invoice"));
    act(() => closeOf("Invoice for Acme").click());
    expect(sent().map((action) => action.type)).toEqual(["switchTask"]);
    expect(sent()[0]).toMatchObject({ botId: "kiwi", threadId: "main" });
    expect(closedThreadTabsFor("kiwi").has("invoice")).toBe(true);
  });

  it("closes the blank New thread tab by going back to the thread open before it, archiving nothing", () => {
    store.state = { bots: [{ id: "kiwi", threadId: "launch" }], newChat: null };
    render(kiwi(FIVE, newChatThreadId("kiwi")));
    expect(tabs().at(-1)?.title).toBe(t("task.newShort"));
    expect(tab(t("task.newShort")).getAttribute("aria-selected")).toBe("true");
    act(() => closeOf(t("task.newShort")).click());
    expect(sent()).toEqual([{ type: "switchTask", botId: "kiwi", threadId: "launch" }]);
  });

  it("closes a tab locally on a middle click without archiving it", () => {
    render(kiwi(FIVE, "launch"));
    act(() => { tab("Call notes").dispatchEvent(new MouseEvent("auxclick", { bubbles: true, button: 1 })); });
    expect(sent()).toEqual([]);
    expect(closedThreadTabsFor("kiwi").has("notes")).toBe(true);
  });

  it("leads with the bot's avatar and name, which open its panel", () => {
    render(kiwi(FIVE, "launch"));
    const chip = document.querySelector<HTMLButtonElement>("[data-thread-tabs-bot]")!;
    expect(chip.querySelector('span[dir="auto"]')?.textContent).toBe("Kiwi");
    act(() => chip.click());
    expect(sent()).toEqual([{ type: "toggleSettings", open: true }]);
  });

  it("opens a tab on click and makes a new thread with +", () => {
    render(kiwi(FIVE, "launch"));
    act(() => tab("Berlin trip").click());
    act(() => document.querySelector<HTMLButtonElement>("[data-thread-tabs-new]")!.click());
    expect(sent()).toEqual([{ type: "switchTask", botId: "kiwi", threadId: "trip" }, { type: "newTask", botId: "kiwi" }]);
  });

  it("renames a tab in place on a double-click", () => {
    render(kiwi(FIVE, "launch"));
    act(() => { tab("Call notes").dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); });
    const input = document.querySelector<HTMLInputElement>(`input[aria-label="${t("task.renameAria")}"]`)!;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => { setValue.call(input, "Call with Dana"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
    expect(sent()).toEqual([{ type: "renameTask", botId: "kiwi", threadId: "notes", title: "Call with Dana" }]);
  });
});
