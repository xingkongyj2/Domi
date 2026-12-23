import { describe, expect, it } from "vitest";
import type { Task } from "@/state/store";
import { newChatThreadId } from "@/state/new-chat";
import { neighbourOf, showsTabs, stripTabs, threadTabs, type TabsBot } from "./thread-tabs";

const task = (threadId: string, at: number, extra: Partial<Task> = {}): Task => ({ threadId, title: threadId, createdAt: at, lastThreadOrderAt: at, ...extra });

const bot = (tasks: Task[], extra: Partial<TabsBot> = {}): TabsBot => ({ id: "kiwi", threadId: tasks[0]?.threadId ?? "", tasks, ...extra });

describe("thread tabs", () => {
  it("keeps pinned threads first and appends newer conversations after older ones", () => {
    const tabs = threadTabs(bot([task("old", 1), task("launch", 2, { pinned: true }), task("new", 5), task("mid", 3)], { threadId: "mid" }));
    expect(tabs.map((tab) => tab.threadId)).toEqual(["launch", "old", "mid", "new"]);
    expect(tabs[0].pinned).toBe(true);
  });

  it("leaves out archived, snoozed, closed, routine and burst threads, unless one is open", () => {
    const tasks = [
      task("mine", 9), task("gone", 8, { archivedAt: 1 }), task("later", 7, { snoozedUntil: 0 }), task("run", 6, { routineRunId: "r1" }),
      task("burst", 5, { openedBy: { botId: "b", name: "Rio", at: 1, burstId: "x" } }), task("closed", 4, { closedBy: { botId: "b", name: "Rio", at: 1 } }),
    ];
    expect(threadTabs(bot(tasks, { threadId: "mine" })).map((tab) => tab.threadId)).toEqual(["mine"]);
    expect(threadTabs(bot(tasks, { threadId: "gone" })).map((tab) => tab.threadId)).toEqual(["gone", "mine"]);
    expect(threadTabs(bot(tasks, { threadId: "mine", switchingTo: "run" })).map((tab) => tab.threadId)).toEqual(["run", "mine"]);
  });

  it("counts a thread another bot opened while it is still going, so a bot whose work comes from teammates gets its switcher", () => {
    const lead = { botId: "lead", name: "Lead", at: 1 };
    const tasks = [task("main", 1, { openedBy: lead }), task("steer", 3, { openedBy: lead }), task("gemini", 2, { openedBy: lead }), task("done", 4, { openedBy: lead, closedBy: lead })];
    const helper = bot(tasks, { threadId: "main", mainThreadId: "main" });
    expect(threadTabs(helper).map((tab) => tab.threadId)).toEqual(["main", "gemini", "steer"]);
    expect(showsTabs(threadTabs(helper))).toBe(true);
  });

  it("keeps the main thread whoever opened it, even when another thread is on screen", () => {
    const tasks = [task("main", 1, { routineRunId: "r" }), task("other", 2)];
    expect(threadTabs(bot(tasks, { threadId: "other", mainThreadId: "main" })).map((tab) => tab.threadId)).toEqual(["main", "other"]);
  });

  it("shows the pill switcher only for two threads or more, the blank New thread chat counted", () => {
    const one = bot([task("only", 1)]);
    expect(showsTabs(threadTabs(one))).toBe(false);
    expect(showsTabs(threadTabs({ ...one, threadId: newChatThreadId(one.id) }))).toBe(true);
  });

  it("gives the strip a tab for a bot's one thread, with no close", () => {
    const one = bot([task("only", 1)], { mainThreadId: "elsewhere" });
    expect(stripTabs(one)).toEqual(threadTabs(one));
    expect(stripTabs(one)).toEqual([expect.objectContaining({ threadId: "only", closable: false, draft: false })]);
  });

  it("appends the open thread before its row arrives", () => {
    expect(stripTabs(bot([], { threadId: "fresh", busy: true }))).toEqual([
      { threadId: "fresh", title: "New thread", pinned: false, working: true, draft: false, closable: false, renamable: false },
    ]);
    const tabs = stripTabs(bot([task("pin", 1, { pinned: true }), task("a", 2)], { threadId: "fresh" }));
    expect(tabs.map((tab) => tab.threadId)).toEqual(["pin", "a", "fresh"]);
    expect(stripTabs(bot([], { threadId: "" }))).toEqual([]);
  });

  it("keeps the draft and its saved thread at the end even if the server returns the newest thread first", () => {
    const tasks = [task("pin", 1, { pinned: true }), task("a", 3), task("b", 2)];
    const draft = newChatThreadId("kiwi");
    const tabs = stripTabs(bot(tasks, { threadId: draft }));
    expect(tabs.map((tab) => tab.threadId)).toEqual(["pin", "b", "a", draft]);
    expect(tabs.at(-1)).toMatchObject({ draft: true, closable: true, renamable: false });
    const saved = stripTabs(bot([task("saved", 4), ...tasks], { threadId: "saved" }));
    expect(saved.map((tab) => tab.threadId)).toEqual(["pin", "b", "a", "saved"]);
  });

  it("has no close on the main thread, a running one, a shared chat or the last one left", () => {
    const tabs = threadTabs(bot([
      task("main", 5), task("busy", 4, { busy: true }), task("shared", 3, { sharedChat: true }), task("plain", 2),
    ], { mainThreadId: "main", threadId: "plain" }));
    expect(Object.fromEntries(tabs.map((tab) => [tab.threadId, tab.closable]))).toEqual({ main: false, busy: false, shared: false, plain: true });
    expect(threadTabs(bot([task("only", 1)], { mainThreadId: "elsewhere" }))[0].closable).toBe(false);
  });

  it("marks the open thread running while its bot is busy", () => {
    const tabs = threadTabs(bot([task("a", 2), task("b", 1)], { threadId: "a", busy: true }));
    expect(tabs.map((tab) => tab.working)).toEqual([false, true]);
  });

  it("moves to the tab after a closed one, else the one before", () => {
    const tabs = threadTabs(bot([task("a", 1), task("b", 2), task("c", 3)]));
    expect(neighbourOf(tabs, "a")).toBe("b");
    expect(neighbourOf(tabs, "c")).toBe("b");
    expect(neighbourOf(tabs, "nope")).toBeUndefined();
  });
});
