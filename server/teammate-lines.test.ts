import { describe, expect, it } from "vitest";

import { createGoalCards } from "./host/goal-cards.ts";
import { sentRow, teammateResultRow, WAIT_CARD_CLOSED_REASON } from "./host/handoff-sent.ts";
import { briefCrossingLabel, recallCrossingLabel } from "./recall-disclosure.ts";
import "./server-line-packs.ts";
import { serverLine } from "./server-lines.ts";
import type { Message } from "./store.ts";
import { queuedBehindPersonText, settledWaitingChip } from "./waiting-on-person.ts";

const ada = { id: "ada", name: "Ada", color: "blue" as const };
const biber = { id: "biber", name: "Biber", color: "red" as const };

describe("what a conversation shows about a teammate's work", () => {

  it("says a hand-off went out in the language of the sender's conversation", () => {
    expect(sentRow({ sender: ada, recipient: biber, threadId: "t", via: "direct", language: "de" }).tool?.name).toBe("已发送给Biber");
    expect(sentRow({ sender: ada, recipient: biber, threadId: "t", via: "direct", room: { id: "g", name: "Launch", here: true }, language: "de" }).tool?.name)
      .toBe("已直接发送给Biber：它不在这个群聊中。");
    expect(sentRow({ sender: ada, recipient: biber, threadId: "t", via: "lane", room: { id: "g", name: "Launch", here: false } }).tool?.name).toBe("已发送给Biber · Launch");
    expect(sentRow({ sender: ada, recipient: biber, threadId: "t", via: "direct", language: "de" }).threadRef?.title).toBe("队友的工作");
  });

  it("says how the work came back", () => {
    expect(teammateResultRow("de", { status: "completed", result: "Done", groupId: "g" }, "Biber", undefined, "Launch")).toBe("Biber已回复 · Launch");
    expect(teammateResultRow("de", { status: "failed", result: "boom\nmore" }, "Biber", undefined, undefined)).toBe("Biber：失败：boom");
    expect(teammateResultRow("de", { status: "completed", result: "" }, undefined, "team access changed", undefined)).toBe("结果已扣留：team access changed");
    expect(teammateResultRow(undefined, { status: "cancelled", result: "stopped" }, undefined, undefined, undefined)).toBe("队友：已取消：stopped");
  });

  it("keeps the stored English cancellation reason and displays it in Chinese", () => {
    expect(WAIT_CARD_CLOSED_REASON).toBe("The card it waited on was replaced or closed");
    expect(serverLine(undefined, "server.teammates.waitCardClosed")).toBe("它等待的卡片已被替换或关闭");
  });

  it.each([undefined, "pt-br", "de"])("displays a saved cancellation in Chinese for %s", (language) => {
    expect(teammateResultRow(language, { status: "cancelled", result: WAIT_CARD_CLOSED_REASON }, "Biber", undefined, undefined)).toContain("它等待的卡片已被替换或关闭");
  });

  it.each([
    ["pt-br", "en", "Biber：已取消：它等待的卡片已被替换或关闭"],
    ["en", "pt-br", "Biber：已取消：它等待的卡片已被替换或关闭"],
  ])("shows a %s requester's cancelled card wait from a %s child", (parentLanguage, childLanguage, expected) => {
    const child = { status: "cancelled", result: serverLine(childLanguage, "server.teammates.waitCardClosed") };
    expect(teammateResultRow(parentLanguage, child, "Biber", undefined, undefined)).toBe(expected);
  });

  it("keeps other cancellation diagnostics unchanged", () => {
    expect(teammateResultRow("pt-br", { status: "cancelled", result: "A different stop reason\nmore" }, "Biber", undefined, undefined))
      .toBe("Biber：已取消：A different stop reason");
  });

  it("says what came of a teammate's question or approval, and what waits behind the person", () => {
    expect(settledWaitingChip("Biber", "answer", "allow", "user", "de")).toEqual({ name: "@Biber已收到你的回答", ok: true });
    expect(settledWaitingChip("Biber", "approval", "allow", "timeout", "de").name).toBe("没有人及时回应@Biber的批准请求，该步骤没有运行");
    expect(settledWaitingChip("Biber", "approval", "deny", "user")).toEqual({ name: "@Biber的请求已被拒绝", ok: false });
    expect(queuedBehindPersonText("Biber", "question", "Release", "de")).toBe("在「Release」中排在你的回答之后，等待@Biber");
    expect(recallCrossingLabel("Biber", 1, "de")).toBe("Biber从与你的私聊中调取了 1 条消息");
    expect(briefCrossingLabel("Biber", 3)).toBe("Biber的近期工作摘要涵盖与你的 3 个私聊");
  });

  it("writes a room goal's card in the room's language", () => {
    const lines: Message[] = [];
    const store = {
      appendMessage: (_threadId: string, message: Omit<Message, "id" | "at">) => { const full = { id: `m${lines.length + 1}`, at: 1, ...message } as Message; lines.push(full); return full; },
      bot: () => null,
      messagesFor: () => lines,
      patchMessage: (_threadId: string, id: string, patch: Partial<Message>) => { const line = lines.find((one) => one.id === id)!; Object.assign(line, patch); return line; },
    };
    const goals = createGoalCards({ store: store as never, routines: () => null, notify: () => {}, routineSourceOwner: () => null, routineSourceThread: () => null });
    const run = goals.start("room", biber, "Ship the release", "run-1");
    expect(lines[0]!.text).toBe("目标进行中：Biber正在协调这个目标。");
    expect(lines[0]!.goalRun?.detail).toBe("Biber正在协调这个目标。");
    goals.finish("room", run, "needs-input", "Welche Version?", () => true);
    expect(lines[0]!.text).toBe("目标需要你回复：Welche Version?");
  });
});
