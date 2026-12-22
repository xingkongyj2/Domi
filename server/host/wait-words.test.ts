import { describe, expect, it } from "vitest";

import type { HandoffView } from "../coordinator.ts";
import { createQueuedNotes, createWaitWords, QUEUED_NOTE_AFTER_MS, type QueuedNotesDeps } from "./wait-words.ts";

const words = (starter: boolean, language?: string) => {
  const held: [string, string][] = [];
  return { held, waits: createWaitWords({ language: () => language, starter: () => starter, held: (threadId, why) => held.push([threadId, why]), changed: () => {} }) };
};

describe("how a wait for memory reads", () => {
  it("names what runs and what is ahead, and that it starts by itself", () => {
    expect(words(false).waits.text("t", { first: true, running: 1, ahead: 2 }))
      .toBe("正在等待这个 Cloud 的内存。正在运行：1。排在前面：2。有空间时会自动开始。");
    expect(words(false).waits.text("t", { first: false, running: 1, ahead: 0 })).toBe("仍在等待内存。正在运行：1。排在前面：0。");
  });

  it("says a bigger plan runs more on Starter only, once, in the person's language", () => {
    expect(words(true).waits.text("t", { first: true, running: 1, ahead: 0 })).toContain("Starter 一次大约只能运行一个任务。更大的方案可以同时运行更多。");
    expect(words(false).waits.text("t", { first: true, running: 1, ahead: 0 })).not.toContain("Starter");
    expect(words(true).waits.text("t", { first: false, running: 1, ahead: 0 })).not.toContain("Starter");
    expect(words(true, "xx").waits.text("t", { first: true, running: 1, ahead: 0 })).toContain("正在运行：1。排在前面：0。");
  });

  it("records the limit and what is ahead", () => {
    const { waits, held } = words(true);
    waits.began("t", { running: 1, ahead: 3 });
    waits.began("u", { running: 2, ahead: 1, limit: 2 });
    expect(held).toEqual([["t", "memory: 1 running, 3 ahead, on Starter"], ["u", "plan: 2 at once, 1 ahead"]]);
  });

  it("speaks of this server, not a Cloud or a plan, on a self-hosted one: room, or its number of tasks at once", () => {
    expect(words(false).waits.text("t", { first: true, running: 6, ahead: 2, server: true }))
      .toBe("正在等待当前服务空闲名额。运行中：6，前方排队：2。有空位时将自动开始。");
    expect(words(false).waits.text("t", { first: false, running: 6, ahead: 0, server: true })).toBe("仍在等待当前服务空闲名额。运行中：6，前方排队：0。");
    expect(words(false).waits.text("t", { first: true, running: 7, ahead: 1, limit: 7, server: true }))
      .toBe("正在排队等待执行：当前服务同时运行 7 个任务，前方排队：1。有任务结束后将自动开始。");
    expect(words(false).waits.text("t", { first: false, running: 7, ahead: 0, limit: 7, server: true })).toBe("仍在排队等待执行：当前服务同时运行 7 个任务，前方排队：0。");
    const { waits, held } = words(false);
    waits.began("t", { running: 6, ahead: 2, server: true });
    waits.began("u", { running: 7, ahead: 1, limit: 7, server: true });
    expect(held).toEqual([["t", "room: 6 running, 2 ahead"], ["u", "server: 7 at once, 1 ahead"]]);
  });

  it("names the plan's limit, not memory, when that is what the turn waits for", () => {
    expect(words(true).waits.text("t", { first: true, running: 2, ahead: 1, limit: 2 }))
      .toBe("等待中：此 Cloud 的 Starter 一次运行 2 个任务。前面还有 1 个。有任务完成后会自动开始；更大的方案可以同时运行更多。");
    expect(words(true).waits.text("t", { first: false, running: 2, ahead: 0, limit: 2 })).toBe("仍在等待：Starter 一次运行 2 个任务。前面还有 0 个。");
  });
});

describe("how a held send reads", () => {
  it("says why, and offers a bigger plan only where the plan is what holds it", () => {
    expect(words(true).waits.queued("t", "capacity")).toContain("更大的方案可以运行更多");
    expect(words(false).waits.queued("t", "capacity")).toBe("已排入队列——等这个机器人有空闲的对话名额时就会开始。");
    expect(words(true).waits.queued("t", "group-turn")).toContain("助手正在群聊中回复");
    expect(words(true).waits.queued("t", undefined)).toBeUndefined();
  });
});

describe("a hand-off held a while", () => {
  const node = { id: "h", threadId: "t", botId: "b", lastProgressAt: 0, status: "queued" } as HandoffView;
  const notes = (over: Partial<QueuedNotesDeps> = {}, now = QUEUED_NOTE_AFTER_MS) => {
    const posted: string[] = [];
    const note = createQueuedNotes({ now: () => now, language: () => undefined, botName: () => "Ops", parent: () => ({ threadId: "p" }) as HandoffView, post: (_p, _n, line) => posted.push(line), node: () => node,
      threadBusy: () => false, slots: () => ({ busy: [], limit: 16 }), groupTurn: () => false, waitsForComputer: () => false, behindPerson: () => undefined, ...over });
    return { note, posted };
  };

  it("says which limit, once", () => {
    const { note, posted } = notes({ slots: () => ({ busy: [{ threadId: "a", title: "A" }, { threadId: "c", title: "C" }], limit: 2 }) });
    note(node);
    note(node);
    expect(posted).toEqual(["Ops还没有开始：它已在同时运行 2 个对话中的 2 个。"]);
  });

  it("names an earlier turn in its thread, and a room turn", () => {
    const thread = notes({ threadBusy: () => true });
    thread.note(node);
    expect(thread.posted).toEqual(["Ops还没有开始：那个对话中上一轮仍在运行。"]);
    const room = notes({ groupTurn: () => true });
    room.note(node);
    expect(room.posted).toEqual(["Ops 还没开始处理，正在群聊中完成本轮回复。"]);
  });

  it("says it once for each of several hand-offs held behind the same turn, however often the queue is checked", () => {
    const held = ["r1", "r2", "q"].map((id) => ({ ...node, id, status: id === "q" ? "queued" : "resume" }) as HandoffView);
    const posted: string[] = [];
    const { note } = notes({ threadBusy: () => true, node: (id) => held.find((n) => n.id === id), post: (_p, n) => posted.push(n.id) });
    for (let tick = 0; tick < 4; tick++) for (const n of held) note(n);
    expect(posted).toEqual(["r1", "r2", "q"]);
  });

  it("forgets a hand-off once it has started, so finished ones are not kept", () => {
    const held = new Map(["a", "b", "c"].map((id) => [id, { ...node, id, status: "resume" } as HandoffView]));
    const looked: string[] = [];
    const posted: string[] = [];
    const { note } = notes({ threadBusy: () => true, node: (id) => (looked.push(id), held.get(id)), post: (_p, n) => posted.push(n.id) });
    note(held.get("a")!);
    held.set("a", { ...held.get("a")!, status: "completed" });
    looked.length = 0;
    note(held.get("b")!);
    expect(looked).toEqual(["a"]);
    expect(posted).toEqual(["a", "b"]);
    looked.length = 0;
    note(held.get("c")!);
    expect(looked).toEqual(["b"]);
    expect(posted).toEqual(["a", "b", "c"]);
  });

  it("forgets a hand-off whose lookup is gone", () => {
    const held = new Map(["a", "b", "c"].map((id) => [id, { ...node, id, status: "resume" } as HandoffView]));
    const looked: string[] = [];
    const posted: string[] = [];
    const { note } = notes({ threadBusy: () => true, node: (id) => (looked.push(id), held.get(id)), post: (_p, n) => posted.push(n.id) });
    note(held.get("a")!);
    held.delete("a");
    note(held.get("b")!);
    looked.length = 0;
    note(held.get("c")!);
    expect(looked).toEqual(["b"]);
    expect(posted).toEqual(["a", "b", "c"]);
  });

  it("stays quiet for a short hold, a room's own hand-off, a computer's wait and a person's open card, which say so themselves", () => {
    const busy = { threadBusy: () => true };
    for (const { over, at, row } of [
      { over: busy, at: QUEUED_NOTE_AFTER_MS - 1, row: node },
      { over: busy, at: QUEUED_NOTE_AFTER_MS, row: { ...node, groupId: "g" } as HandoffView },
      { over: { ...busy, waitsForComputer: () => true }, at: QUEUED_NOTE_AFTER_MS, row: node },
      { over: { ...busy, behindPerson: () => ({ kind: "question" as const, title: "Pick" }) }, at: QUEUED_NOTE_AFTER_MS, row: node },
    ]) {
      const { note, posted } = notes(over, at);
      note(row);
      expect(posted).toEqual([]);
    }
  });
});
