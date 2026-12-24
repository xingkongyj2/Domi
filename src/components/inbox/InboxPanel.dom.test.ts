// @vitest-environment happy-dom
import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const server = vi.hoisted(() => ({
  calls: [] as Array<{ path: string; method: string; body?: unknown }>,
  view: null as null | { rows: Array<{ id: string; tab: string; kind?: string; unread?: boolean }> },
  replies: new Map<string, string>(),
}));
vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => true }));
vi.mock("../../state/api", () => ({
  api: vi.fn(async (path: string, init?: RequestInit) => {
    server.calls.push({ path, method: init?.method ?? "GET", ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}) });
    const thread = /^\/api\/threads\/([\w-]+)\/messages\?/.exec(path)?.[1];
    if (thread) {
      const text = server.replies.get(thread);
      return { messages: text ? [{ id: "reply", role: "bot", kind: "text", text }] : [] };
    }
    const done = /^\/api\/inbox\/([\w-]+)\/done$/.exec(path);
    if (done && server.view) server.view = { ...server.view, rows: server.view.rows.map((row) => (row.id === done[1] ? { ...row, tab: "done", unread: false } : row)) };
    if (path === "/api/inbox/read-all" && server.view) server.view = { ...server.view, rows: server.view.rows.map((row) => (row.unread && row.kind === "result"
      ? { ...row, unread: false, tab: "done" }
      : { ...row, unread: false })) };
    return server.view;
  }),
}));

import { initialState, StoreContext, type AppState, type Bot, type Group } from "@/state/store";
import { BOT_BUTTON, botButtonTone } from "@/lib/bot-button";
import { closeInbox, currentInbox, currentInboxPanel, inboxVersion, openInbox, setInboxView, useInboxLoader } from "@/state/inbox";
import { approvalRow, INBOX_NOW, inboxView, messageRow, questionRow, reportRow, settledRow } from "@/testing/inbox-fixture";
import type { InboxRow, InboxView } from "../../../shared/inbox";
import { InboxCardSlot } from "./InboxCard";
import { InboxPanel } from "./InboxPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
const dispatch = vi.fn();
const mount = (child: ReactElement, bots: Bot[] = [], groups: Group[] = []) => act(async () => {
  root.render(createElement(StoreContext.Provider,
    { value: { state: { ...initialState, bots, groups } as AppState, dispatch, flushBotPatches: vi.fn(), refreshInstances: vi.fn(), refreshModels: vi.fn() } as never }, child));
});
const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
const click = (selector: string) => act(async () => { document.querySelector<HTMLElement>(selector)!.click(); });
const shown = (view: InboxView) => { server.view = view; setInboxView(view); };

beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  server.calls.length = 0;
  server.replies.clear();
  dispatch.mockClear();
  shown(inboxView());
});
afterEach(() => {
  act(() => root.unmount());
  closeInbox();
  setInboxView(null);
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("the inbox panel", () => {
  it("is one list, newest first, with a dot on what waits on the person and no tabs, and reads one line in full", async () => {
    openInbox();
    await mount(createElement(InboxPanel));
    expect(document.querySelector("[role=tablist], [data-inbox-tab]")).toBeNull();
    const listed = () => [...document.querySelectorAll<HTMLElement>("[data-inbox-row]")].map((row) => row.dataset.inboxRow);
    expect(listed()).toEqual([approvalRow.id, questionRow.id, messageRow.id, reportRow.id]);
    expect(listed(), "a settled line is not listed again").not.toContain(settledRow.id);
    expect([...document.querySelectorAll<HTMLElement>("[data-inbox-row] [data-inbox-waits]")].map((dot) => dot.closest<HTMLElement>("[data-inbox-row]")!.dataset.inboxRow)).toEqual([approvalRow.id, questionRow.id]);
    expect(document.querySelector(`[data-inbox-row="${approvalRow.id}"]`)!.hasAttribute("data-unread")).toBe(true);
    await click(`[data-inbox-row="${messageRow.id}"] button`);
    expect(document.querySelector(`[data-inbox-reading="${messageRow.id}"]`)?.textContent).toContain("The launch moved to Friday.");
    expect(server.calls, "it is read after a moment on screen, not at once").not.toContainEqual({ path: `/api/inbox/${messageRow.id}/read`, method: "POST" });
    expect(document.querySelector("textarea"), "a message that waits on an answer takes a reply").not.toBeNull();
    await click('[aria-label="返回列表"]');
    expect(listed()).toEqual([approvalRow.id, questionRow.id, messageRow.id, reportRow.id]);
  });

  it("answers an ask from its row through the copy's own card, as the chat's buttons do, and marks news done", async () => {
    openInbox();
    await mount(createElement(InboxPanel));
    await click(`[data-inbox-row="${approvalRow.id}"] [data-inbox-action="allow"]`);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "decideRequest", threadId: "inbox", requestId: "req-approval", behavior: "allow" }));
    await click(`[data-inbox-row="${questionRow.id}"] [data-inbox-action="close"]`);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "decideRequest", threadId: "inbox", requestId: "req-question", behavior: "answer" }));
    await click(`[data-inbox-row="${reportRow.id}"] [data-inbox-action="done"]`);
    expect(server.calls).toContainEqual({ path: `/api/inbox/${reportRow.id}/done`, method: "POST" });
    expect(document.querySelector(`[data-inbox-row="${reportRow.id}"]`), "it leaves the list at once").toBeNull();
  });

  it("marks every unread line read from one control that only shows while something is unread, and answers no ask", async () => {
    openInbox();
    await mount(createElement(InboxPanel));
    const rowIds = () => [...document.querySelectorAll<HTMLElement>("[data-inbox-row]")].map((row) => row.dataset.inboxRow);
    const unreadIds = () => [...document.querySelectorAll<HTMLElement>("[data-inbox-row][data-unread]")].map((row) => row.dataset.inboxRow);
    expect(unreadIds()).toEqual([approvalRow.id, messageRow.id, reportRow.id]);
    expect(document.querySelector("[data-inbox-mark-all]")!.textContent).toBe("全部标为已读");
    await click("[data-inbox-mark-all]");
    expect(server.calls).toContainEqual({ path: "/api/inbox/read-all", method: "POST" });
    expect(unreadIds()).toEqual([]);
    expect(rowIds(), "the finished work leaves the list, the rest stays").toEqual([approvalRow.id, questionRow.id, messageRow.id]);
    expect(document.querySelector(`[data-inbox-row="${approvalRow.id}"] [data-inbox-action="allow"]`), "the ask still waits on its answer").not.toBeNull();
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "decideRequest" }));
    expect(server.calls.filter((call) => /\/(done)$/.test(call.path))).toEqual([]);
    expect(currentInbox()!.rows.map((row) => [row.id, row.tab])).toEqual(server.view!.rows.map((row) => [row.id, row.tab]));
    expect(document.querySelector("[data-inbox-mark-all]"), "nothing is unread").toBeNull();
  });

  it("keeps the control out of an inbox with nothing unread", async () => {
    shown(inboxView([{ ...approvalRow, unread: false }, { ...messageRow, unread: false }]));
    openInbox();
    await mount(createElement(InboxPanel));
    expect(document.querySelector("[data-inbox-row]")).not.toBeNull();
    expect(document.querySelector("[data-inbox-mark-all]")).toBeNull();
  });

  it("opens the conversation a finished notice came from when the person clicks it", async () => {
    const notice: InboxRow = { ...reportRow, id: "line-notice", origin: { botId: "reporter", threadId: "rep-daily", title: "Daily digest", messageId: "m-report" } };
    shown(inboxView([notice]));
    openInbox();
    await mount(createElement(InboxPanel), [{ id: "reporter", name: "Reporter", color: "orange" } as Bot]);
    await click(`[data-inbox-row="${notice.id}"] button`);
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "revealThread", threadId: "rep-daily" }));
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "focusMessage", threadId: "rep-daily", messageId: "m-report" }));
    expect(document.querySelector(`[data-inbox-reading="${notice.id}"]`), "it is not read in the panel").toBeNull();
  });

  it("keeps what it took out of the list where the person can find it again", async () => {
    shown(inboxView([approvalRow, { ...reportRow, tab: "done" }]));
    openInbox();
    await mount(createElement(InboxPanel));
    const listed = () => [...document.querySelectorAll<HTMLElement>("[data-inbox-row]")].map((row) => row.dataset.inboxRow);
    expect(listed(), "a settled line is not listed again").toEqual([approvalRow.id]);
    await click("[data-inbox-done-toggle]");
    expect(listed()).toEqual([approvalRow.id, reportRow.id]);
  });

  it("is a sheet at phone width", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("max-width"), addEventListener() {}, removeEventListener() {} }));
    openInbox();
    await mount(createElement(InboxPanel));
    expect(document.querySelector('[data-inbox-panel="sheet"]')).not.toBeNull();
    expect(document.querySelector('[data-inbox-panel="side"]')).toBeNull();
  });

  it("shows a pinned conversation once, and counts none of its finished work", async () => {
    const reporter = {
      id: "reporter", name: "Reporter", threadId: "rep-main", tasks: [
        { threadId: "rep-daily", title: "Daily digest", createdAt: 0, updatedAt: INBOX_NOW, pinned: true, unread: true },
        { threadId: "rep-old", title: "Older digest", createdAt: 0, updatedAt: INBOX_NOW - 60_000, pinned: true },
      ],
    } as unknown as Bot;
    shown(inboxView([{ ...reportRow, unread: true }]));
    openInbox();
    await mount(createElement(InboxPanel), [reporter]);
    expect([...document.querySelectorAll("[data-pinned-title]")].map((el) => el.textContent)).toEqual(["Daily digest", "Older digest"]);
    const active = [...document.querySelectorAll("[data-inbox-active] button")].map((button) => button.textContent).join(" ");
    expect(active, "the pinned section already shows it").not.toContain("Daily digest");
    const finished = [...document.querySelectorAll("[data-inbox-finished] button")].map((button) => button.textContent).join(" ");
    expect(finished).not.toContain("Older digest");
    expect(document.querySelector("[data-inbox-tab-count]"), "finished work is Activity, which has no number").toBeNull();
  });
});

describe("the inbox's card in the chat", () => {
  const lines = (ids: string[]) => createElement("div", null, ...ids.map((id) => createElement(InboxCardSlot, { key: id, threadId: "inbox", messageId: id })));

  it("sits once, under the newest line that needed the person, and opens the inbox", async () => {
    await mount(lines([settledRow.id, reportRow.id, messageRow.id, questionRow.id, approvalRow.id]));
    expect(document.querySelectorAll("[data-inbox-card]")).toHaveLength(1);
    expect(document.querySelector('[data-inbox-card="open"]')!.getAttribute("aria-label")).toBe("2 项待你处理 · 2 项供你参考");
    expect([...document.querySelectorAll("[data-inbox-card] [data-inbox-row]")].map((row) => (row as HTMLElement).dataset.inboxRow)).toEqual([approvalRow.id, questionRow.id]);
    expect([...document.querySelectorAll('[data-inbox-card] [data-inbox-action="allow"]')].filter((button) => !button.closest("[data-inbox-row]")),
      "the line the card sits under answers on its own card").toEqual([]);
    await click('[data-inbox-card] [data-inbox-choice="Pricing"]');
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "decideRequest", threadId: "inbox", requestId: "req-question", behavior: "answer", message: "Pricing" }));
    await click('[data-inbox-card] header button');
    expect(currentInboxPanel()).toMatchObject({ open: true, reading: null });
    await mount(createElement(InboxCardSlot, { threadId: "elsewhere", messageId: approvalRow.id }));
    expect(document.querySelector("[data-inbox-card]"), "never in another conversation").toBeNull();
  });

  it("shrinks to one line when nothing waits, and moves under a new ask once it lands", async () => {
    const caughtUp = inboxView([messageRow, reportRow, { ...settledRow }]);
    shown({ ...caughtUp, anchor: settledRow.id });
    await mount(lines([settledRow.id, reportRow.id, messageRow.id]));
    expect(document.querySelector('[data-inbox-card="caught-up"]')?.textContent).toContain("全部处理完毕 · 2 项供你参考");
    const later = { ...approvalRow, id: "line-later" };
    await act(async () => { shown({ ...inboxView([later, messageRow, reportRow, settledRow]), anchor: later.id }); });
    await mount(lines([settledRow.id, reportRow.id, messageRow.id, later.id]));
    const cards = document.querySelectorAll("[data-inbox-card]");
    expect(cards).toHaveLength(1);
    expect(cards[0]!.getAttribute("data-inbox-card")).toBe("open");
  });
});

describe("answer buttons in the asking bot's colour", () => {
  const reporter = { id: "reporter", name: "Reporter", color: "orange" } as Bot;
  /** The answer under a line, not the quick action on the row itself. */
  const answer = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find((button) => !button.closest("[data-inbox-row]"))!;
  const own = (selector: string) => {
    const button = answer(selector);
    expect(button.className.split(" ")).toContain(BOT_BUTTON);
    expect(button.style.getPropertyValue("--bot-button")).toBe(botButtonTone("orange").fill);
    expect(button.style.getPropertyValue("--bot-button-ink")).toBe(botButtonTone("orange").ink);
  };

  it("paints Allow on the chat's card and in the panel in the colour of the bot the line is from", async () => {
    shown({ ...inboxView(), anchor: questionRow.id });
    await mount(createElement(InboxCardSlot, { threadId: "inbox", messageId: questionRow.id }), [reporter]);
    own('[data-inbox-card] [data-inbox-action="allow"]');
    expect(answer('[data-inbox-card] [data-inbox-action="deny"]').className.split(" ")).not.toContain(BOT_BUTTON);
    openInbox({ reading: approvalRow.id });
    await mount(createElement(InboxPanel), [reporter]);
    own('[data-inbox-reading] [data-inbox-action="allow"]');
  });

  it("keeps the plain primary for a teammate's line and for a bot this app does not know", async () => {
    openInbox({ reading: messageRow.id });
    await mount(createElement(InboxPanel), [reporter]);
    const send = document.querySelector<HTMLElement>('[data-inbox-reading] button[type="submit"]')!;
    expect(send.className.split(" ")).not.toContain(BOT_BUTTON);
    expect(send.className.split(" ")).toContain("bg-accent");
    shown({ ...inboxView(), anchor: questionRow.id });
    await mount(createElement(InboxCardSlot, { threadId: "inbox", messageId: questionRow.id }));
    expect(answer('[data-inbox-card] [data-inbox-action="allow"]').className.split(" ")).not.toContain(BOT_BUTTON);
  });
});

describe("keeping the list live", () => {
  function Loader({ version }: { version: string }) {
    useInboxLoader(version);
    return null;
  }

  it("reads the list again whenever what it depends on changes", async () => {
    const task = (inboxChangedAt?: number, openAsks?: number) => [{ id: "bens-chief", tasks: [{ threadId: "inbox", inbox: true as const, ...(inboxChangedAt ? { inboxChangedAt } : {}), ...(openAsks ? { openAsks } : {}) }] }];
    expect(inboxVersion([{ id: "solo", tasks: [{ threadId: "t1" }] }]), "nothing is anyone's inbox off a team").toBeNull();
    const first = inboxVersion(task(5, 2));
    expect(inboxVersion(task(6, 2))).not.toBe(first);
    expect(inboxVersion(task(5, 1))).not.toBe(first);
    await mount(createElement(Loader, { version: first! }));
    await settle();
    const reads = () => server.calls.filter((call) => call.path === "/api/inbox").length;
    expect(reads()).toBe(1);
    await mount(createElement(Loader, { version: first! }));
    await settle();
    expect(reads(), "the same version reads nothing").toBe(1);
    await mount(createElement(Loader, { version: inboxVersion(task(6, 1))! }));
    await settle();
    expect(reads()).toBe(2);
  });
});

describe("the inbox's bot and status filters", () => {
  const minutes = (count: number) => INBOX_NOW - count * 60_000;
  const ada = {
    id: "ada", name: "Ada", threadId: "ada-main", tasks: [
      { threadId: "ada-run", title: "Ada running", createdAt: 0, updatedAt: minutes(1), busy: true },
      { threadId: "ada-ask", title: "Ada asking", createdAt: 0, updatedAt: minutes(2), activity: "waiting-on-you" },
      { threadId: "ada-done", title: "Ada finished", createdAt: 0, updatedAt: minutes(500) },
    ],
  } as unknown as Bot;
  const ben = {
    id: "ben", name: "Ben", threadId: "ben-main",
    tasks: Array.from({ length: 10 }, (_, index) => ({ threadId: `ben-${index}`, title: `Ben finished ${index}`, createdAt: 0, updatedAt: minutes(10 + index) })),
  } as unknown as Bot;
  const titles = (section: string) => [...document.querySelectorAll<HTMLElement>(`[${section}] button[title]:not([data-inbox-pin])`)].map((row) => row.querySelector("span.min-w-0 > span")?.textContent ?? row.textContent);
  const choose = (selector: string, value: string) => act(async () => {
    const select = document.querySelector<HTMLSelectElement>(selector)!;
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });

  it("puts an assistant waiting for a reply first on Home and opens the matching conversation", async () => {
    server.replies.set("ben-0", "Reviewed the draft and highlighted three edits.");
    openInbox();
    await mount(createElement(InboxPanel, { fullPage: true }), [ben, ada]);
    const cards = document.querySelectorAll("[data-home-assistant]");
    expect(cards).toHaveLength(2);
    expect(cards[0]?.textContent).toContain("Ada asking");
    expect(cards[1]?.textContent).toContain("Reviewed the draft and highlighted three edits.");
    expect(document.querySelector("[data-home-activity-panel]")).toBeNull();
    await click('[data-home-assistant="ada"]');
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ threadId: "ada-ask" }));
    expect(currentInboxPanel().open).toBe(false);
  });

  it("lists every bot that has a conversation, and keeps the lists whole until the person picks", async () => {
    openInbox();
    await mount(createElement(InboxPanel), [ada, ben]);
    const owners = [...document.querySelectorAll<HTMLOptionElement>("[data-inbox-filter-owner] option")].map((option) => option.textContent);
    expect(owners).toEqual(["全部助手与群聊", "Ada", "Ben"]);
    expect(titles("data-inbox-active")).toEqual(["Ada asking", "Ada running"]);
    expect(titles("data-inbox-finished"), "the newest ten").toEqual(Array.from({ length: 10 }, (_, index) => `Ben finished ${index}`));
  });

  it("shows one bot's conversations, including a finished one older than the newest ten", async () => {
    openInbox();
    await mount(createElement(InboxPanel), [ada, ben]);
    await choose("[data-inbox-filter-owner]", "bot:ada");
    expect(titles("data-inbox-active")).toEqual(["Ada asking", "Ada running"]);
    expect(titles("data-inbox-finished")).toEqual(["Ada finished"]);
    await choose("[data-inbox-filter-status]", "waiting");
    expect(titles("data-inbox-active")).toEqual(["Ada asking"]);
    expect(document.querySelector("[data-inbox-finished]"), "finished conversations are not waiting").toBeNull();
    await choose("[data-inbox-filter-status]", "finished");
    expect(document.querySelector("[data-inbox-active] button[title]")).toBeNull();
    expect(titles("data-inbox-finished")).toEqual(["Ada finished"]);
  });

  it("says when nothing matches, and clears both pickers from there", async () => {
    openInbox();
    await mount(createElement(InboxPanel), [ada, ben]);
    await choose("[data-inbox-filter-owner]", "bot:ben");
    await choose("[data-inbox-filter-status]", "working");
    expect(document.querySelector("[data-inbox-filter-empty]")?.textContent).toContain("没有符合筛选条件的对话。");
    expect(document.querySelector<HTMLSelectElement>("[data-inbox-filter-owner]")!.value, "the picker shows the choice in force").toBe("bot:ben");
    await click("[data-inbox-filter-empty] button");
    expect(document.querySelector("[data-inbox-filter-empty]")).toBeNull();
    expect(document.querySelector<HTMLSelectElement>("[data-inbox-filter-owner]")!.value).toBe("");
    expect(document.querySelector<HTMLSelectElement>("[data-inbox-filter-status]")!.value).toBe("");
    expect(titles("data-inbox-active")).toEqual(["Ada asking", "Ada running"]);
  });


  it("keeps requests first and moves the status counts and switches into filters", async () => {
    shown(inboxView([questionRow, reportRow, messageRow]));
    openInbox({ tab: "activity" });
    await mount(createElement(InboxPanel, { fullPage: true }), [ada, ben]);
    expect(document.querySelector("[data-workbench-metric], [data-inbox-source-rail]")).toBeNull();
    expect(document.querySelector("[data-inbox-tab-count]")?.textContent).toBe("2");
    expect(document.querySelector('[data-inbox-list] [data-inbox-row="line-question"]')?.textContent).toContain(questionRow.text);
    expect(document.querySelector('[data-inbox-list] [data-workbench-thread="ada-ask"]')).not.toBeNull();
    expect(document.querySelector('[data-inbox-finished] [data-inbox-row="line-message"]')).not.toBeNull();
    expect(document.querySelector('[data-inbox-finished] [data-inbox-row="line-report"]')).not.toBeNull();
    await click("[data-inbox-filter-trigger]");
    expect(document.querySelector('[data-workbench-scope="waiting"]')?.textContent).toContain("2");
    await click('[data-workbench-scope="working"]');
    expect(document.querySelector('[data-workbench-scope="working"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector("[data-inbox-list], [data-inbox-finished]")).toBeNull();
    await click('[data-workbench-scope="working"]');
    expect(document.querySelector('[data-workbench-scope="all"]')?.getAttribute("aria-pressed")).toBe("true");
    await click('[data-workbench-source="bot:ben"]');
    expect(document.querySelectorAll("[data-workbench-thread]")).toHaveLength(10);
    await click("[data-inbox-filter-reset]");
    await click("[data-inbox-filter-trigger]");
    await click("[data-inbox-earlier]");
    expect(document.querySelectorAll("[data-inbox-finished] [data-workbench-thread]")).toHaveLength(11);
    await click("[data-inbox-earlier]");
    expect(document.querySelectorAll("[data-inbox-finished] [data-workbench-thread]")).toHaveLength(3);
    expect(document.querySelector('[data-inbox-finished] [data-inbox-row="line-report"]')).not.toBeNull();
  });

  it("keeps team waits out of requests, with a readable status and a working pinned filter", async () => {
    const team = { ...ada, tasks: [
      { threadId: "team", title: "Team lunch", createdAt: 0, updatedAt: minutes(1), waitingForTeammates: true },
      { threadId: "pin", title: "Saved", createdAt: 0, updatedAt: minutes(2), pinned: true },
    ] } as unknown as Bot;
    shown(inboxView([]));
    openInbox({ tab: "activity" });
    await mount(createElement(InboxPanel, { fullPage: true }), [team]);
    expect(document.querySelector("[data-inbox-list], [data-home-tab-badge]")).toBeNull();
    expect(document.querySelector('[data-inbox-active] [data-workbench-thread="team"]')?.textContent).toContain("等其他人回复");
    await click("[data-inbox-filter-trigger]");
    await click('[data-inbox-filter-popover] input[type="checkbox"]');
    expect(document.querySelector('[data-workbench-thread="team"]')).toBeNull();
    expect(document.querySelector("[data-pinned-row]")?.textContent).toContain("Saved");
    await click("[data-inbox-unpin]");
    expect(dispatch).toHaveBeenCalled();
  });

  it("keeps approvals behind explicit actions and retains done history and mark-all", async () => {
    shown(inboxView([approvalRow, settledRow, reportRow]));
    openInbox({ tab: "activity" });
    await mount(createElement(InboxPanel, { fullPage: true }));
    await click('[data-inbox-row="line-approval"] [aria-haspopup="menu"]');
    expect(document.querySelector('[data-menu-key="deny"]')).not.toBeNull();
    expect(dispatch).not.toHaveBeenCalled();
    await click('[data-menu-key="allow"]');
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "decideRequest", behavior: "allow" }));
    await click("[data-inbox-mark-all]");
    await settle();
    expect(document.querySelector('[data-inbox-list] [data-inbox-row="line-approval"]')).not.toBeNull();
    await click("[data-inbox-done-toggle]");
    expect(document.querySelector('[data-inbox-done] [data-inbox-row="line-settled"]')).not.toBeNull();
  });

  it("steps through the filtered activity in display order and keeps the search on return", async () => {
    const follow = { ...questionRow, id: "next", text: "Which alternative?", at: questionRow.at - 10 };
    shown(inboxView([approvalRow, questionRow, follow, messageRow]));
    openInbox({ tab: "activity" });
    await mount(createElement(InboxPanel, { fullPage: true }));
    const input = document.querySelector<HTMLInputElement>("[data-workbench-search]")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "scout");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(document.querySelectorAll("[data-inbox-row]")).toHaveLength(2);
    await click('[data-inbox-row="line-question"] button');
    expect(document.querySelector("[data-inbox-position]")?.textContent).toBe("第 1 项，共 2 项");
    await click('[aria-label="下一个"]');
    expect(document.querySelector('[data-inbox-reading="next"]')).not.toBeNull();
    await click('[aria-label="返回列表"]');
    expect(document.querySelector<HTMLInputElement>("[data-workbench-search]")?.value).toBe("scout");
  });

  it("filters workbench messages by read and unread state and clears all filters together", async () => {
    const botWithUnread = {
      id: "ada",
      name: "Ada",
      threadId: "ada-main",
      tasks: [
        { threadId: "ada-run", title: "Ada running", createdAt: 0, updatedAt: minutes(1), busy: true },
        { threadId: "ada-unread", title: "Ada unread report", createdAt: 0, updatedAt: minutes(2), unread: true },
        { threadId: "ada-done", title: "Ada finished", createdAt: 0, updatedAt: minutes(500) },
      ],
    } as unknown as Bot;
    shown(inboxView([approvalRow, questionRow, settledRow]));
    openInbox({ tab: "activity" });
    await mount(createElement(InboxPanel, { fullPage: true }), [botWithUnread]);

    expect(document.querySelector("[data-inbox-filter-popover]")).toBeNull();
    const filterTrigger = document.querySelector("[data-inbox-filter-trigger]")!;
    const searchInput = document.querySelector("[data-workbench-search]")!;
    expect(Boolean(searchInput.compareDocumentPosition(filterTrigger) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(document.querySelector(`[data-inbox-row="${approvalRow.id}"]`)).not.toBeNull();
    expect(document.querySelector(`[data-inbox-row="${questionRow.id}"]`)).not.toBeNull();

    await click("[data-inbox-filter-trigger]");
    expect(document.querySelector("[data-inbox-filter-trigger]")?.getAttribute("aria-expanded")).toBe("true");
    expect(document.querySelector("[data-inbox-filter-popover]")).not.toBeNull();
    expect(document.querySelector("[data-workbench-unread-count]")?.textContent).toBe("2");

    await click('[data-workbench-read="unread"]');
    expect(document.querySelector("[data-inbox-filter-active-count]")?.textContent).toBe("1");
    expect(document.querySelector('[data-workbench-read="unread"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector(`[data-inbox-row="${approvalRow.id}"]`)).not.toBeNull();
    expect(document.querySelector(`[data-inbox-row="${questionRow.id}"]`)).toBeNull();
    expect(document.querySelector("[data-inbox-active]")).toBeNull();
    expect(document.querySelector('[data-inbox-finished] [data-workbench-thread="ada-unread"]')).not.toBeNull();
    expect(document.querySelector('[data-inbox-finished] [data-workbench-thread="ada-done"]')).toBeNull();
    expect(document.querySelector("[data-inbox-done]")).toBeNull();

    await click('[data-workbench-read="read"]');
    expect(document.querySelector('[data-workbench-read="read"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector(`[data-inbox-row="${approvalRow.id}"]`)).toBeNull();
    expect(document.querySelector(`[data-inbox-row="${questionRow.id}"]`)).not.toBeNull();
    expect(document.querySelector('[data-inbox-active] [data-workbench-thread="ada-run"]')).not.toBeNull();
    expect(document.querySelector('[data-inbox-finished] [data-workbench-thread="ada-done"]')).not.toBeNull();
    expect(document.querySelector('[data-inbox-finished] [data-workbench-thread="ada-unread"]')).toBeNull();
    expect(document.querySelector("[data-inbox-done]")).not.toBeNull();

    await click("[data-inbox-filter-reset]");
    expect(document.querySelector("[data-inbox-filter-active-count]")).toBeNull();
    expect(document.querySelector('[data-workbench-read="all"]')?.getAttribute("aria-pressed")).toBe("true");

    await click('[data-workbench-read="unread"]');
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(document.querySelector("[data-inbox-filter-popover]")).toBeNull();
    expect(document.querySelector("[data-inbox-filter-active-count]")?.textContent).toBe("1");

    await click("[data-inbox-filter-trigger]");
    await click('[data-workbench-scope="working"]');
    expect(document.querySelector("[data-inbox-filter-empty]")).not.toBeNull();

    await click("[data-inbox-filter-empty] button");
    expect(document.querySelector("[data-inbox-filter-empty]")).toBeNull();
    expect(document.querySelector("[data-inbox-filter-active-count]")).toBeNull();
    expect(document.querySelector('[data-workbench-scope="all"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector(`[data-inbox-row="${approvalRow.id}"]`)).not.toBeNull();
    expect(document.querySelector(`[data-inbox-row="${questionRow.id}"]`)).not.toBeNull();
  });

  it("renders stacked group member avatars in workbench thread rows and the source filter, with fallback for empty rooms", async () => {
    const devA = { id: "dev-a", name: "Dev A", color: "blue", avatarUrl: "/api/attachments/dev-a.png", avatarCrop: "circle", threadId: "a-main", tasks: [] } as unknown as Bot;
    const devB = { id: "dev-b", name: "Dev B", color: "green", avatarUrl: "/api/attachments/dev-b.png", avatarCrop: "circle", threadId: "b-main", tasks: [] } as unknown as Bot;
    const teamRoom = {
      id: "python-team",
      threadId: "py-main",
      name: "Python 研发协作群",
      memberIds: ["dev-a", "dev-b"],
      unread: false,
      createdAt: 0,
      tasks: [{ threadId: "py-main", title: "Capabilities inquiry", createdAt: 0, updatedAt: minutes(18), lastReadMessageId: "m1" }],
    } as unknown as Group;
    const soloRoom = {
      id: "solo-room",
      threadId: "solo-main",
      name: "Solo room",
      memberIds: ["dev-a"],
      unread: false,
      createdAt: 0,
      tasks: [{ threadId: "solo-main", title: "Solo topic", createdAt: 0, updatedAt: minutes(20), lastReadMessageId: "m2" }],
    } as unknown as Group;
    const emptyRoom = {
      id: "empty-room",
      threadId: "empty-main",
      name: "Empty room",
      memberIds: [],
      unread: false,
      createdAt: 0,
      tasks: [{ threadId: "empty-main", title: "Empty topic", createdAt: 0, updatedAt: minutes(25), lastReadMessageId: "m3" }],
    } as unknown as Group;

    shown(inboxView([]));
    openInbox({ tab: "activity" });
    await mount(createElement(InboxPanel, { fullPage: true }), [devA, devB], [teamRoom, soloRoom, emptyRoom]);

    const teamRow = document.querySelector<HTMLElement>('[data-workbench-thread="py-main"]')!;
    expect(teamRow.querySelector('[data-workbench-avatar="group"] [data-group-chat-avatar="paired"]')).not.toBeNull();
    expect([...teamRow.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual([
      "/api/attachments/dev-a.png",
      "/api/attachments/dev-b.png",
    ]);

    await click("[data-inbox-filter-trigger]");
    const teamSource = document.querySelector<HTMLElement>('[data-workbench-source="group:python-team"]')!;
    expect(teamSource.querySelector('[data-group-chat-avatar="paired"]')).not.toBeNull();
    expect([...teamSource.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual([
      "/api/attachments/dev-a.png",
      "/api/attachments/dev-b.png",
    ]);

    const soloRow = document.querySelector<HTMLElement>('[data-workbench-thread="solo-main"]')!;
    expect(soloRow.querySelector('[data-group-chat-avatar="single"]')).not.toBeNull();
    const soloSource = document.querySelector<HTMLElement>('[data-workbench-source="group:solo-room"]')!;
    expect(soloSource.querySelector('[data-group-chat-avatar="single"]')).not.toBeNull();

    const emptyRow = document.querySelector<HTMLElement>('[data-workbench-thread="empty-main"]')!;
    expect(emptyRow.querySelector("[data-group-chat-avatar]")).toBeNull();
    expect(emptyRow.querySelector('[data-workbench-avatar="group"] svg')).not.toBeNull();
    const emptySource = document.querySelector<HTMLElement>('[data-workbench-source="group:empty-room"]')!;
    expect(emptySource.querySelector("[data-group-chat-avatar]")).toBeNull();
    expect(emptySource.querySelector("svg")).not.toBeNull();
  });

  it("keeps both Home labels and distinct mascots visible with an accessible activity alert", async () => {
    shown(inboxView([questionRow]));
    openInbox();
    await mount(createElement(InboxPanel, { fullPage: true }), [ben]);
    const workspace = document.querySelector<HTMLButtonElement>('[data-home-tab="workspace"]')!;
    const activity = document.querySelector<HTMLButtonElement>('[data-home-tab="activity"]')!;
    expect([workspace, activity].map(tab => tab.querySelector("[data-home-tab-label]")?.textContent)).toEqual(["工作台", "动态"]);
    expect([workspace, activity].map(tab => tab.querySelector("[data-tuanzi-shape]")?.getAttribute("data-tuanzi-shape"))).toEqual(["mochi", "bell"]);
    for (const tab of [workspace, activity]) expect(tab.querySelector('[data-tuanzi-material="fur"][data-tuanzi-charm="plain"]')).not.toBeNull();
    const selectedLabel = () => document.querySelector('[data-home-tab][aria-selected="true"] [data-home-tab-label]')?.textContent;
    expect(selectedLabel()).toBe("工作台");
    expect(activity.getAttribute("aria-label")).toBe("动态 (1)");
    expect(activity.querySelector("[data-home-tab-badge]")).not.toBeNull();
    expect(document.querySelector("[data-home-greeting]")).not.toBeNull();
    expect(document.querySelector("[data-home-activity-panel]")).toBeNull();

    await act(async () => activity.click());
    expect(selectedLabel()).toBe("动态");
    expect([workspace.tabIndex, activity.tabIndex]).toEqual([-1, 0]);
    expect(document.querySelector("[data-home-greeting]")).toBeNull();
    expect(document.querySelector("[data-home-activity-panel]")).not.toBeNull();

    await act(async () => {
      activity.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    });
    expect(document.activeElement).toBe(workspace);
    expect(selectedLabel()).toBe("工作台");
    expect([workspace.tabIndex, activity.tabIndex]).toEqual([0, -1]);
    expect(document.querySelector("[data-home-greeting]")).not.toBeNull();
    expect(document.querySelector("[data-home-activity-panel]")).toBeNull();

    await act(async () => shown(inboxView([])));
    expect(activity.getAttribute("aria-label")).toBe("动态");
    expect(activity.querySelector("[data-home-tab-badge]")).toBeNull();
  });
});
