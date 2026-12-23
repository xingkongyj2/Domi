import { describe, expect, it } from "vitest";

import zhCatalog from "../src/locales/zh.json" with { type: "json" };
import { failedTurnCause } from "../shared/failed-turn.ts";
import { CHAT_NOTICE, failedNoticeTool, noticeTool } from "./chat-notices.ts";
import "./server-line-packs.ts";
import { serverLine } from "./server-lines.ts";
import { heldMemberLine, isHeldMemberLine } from "./room-holds.ts";
import { stoppedLine } from "./host/person-first.ts";

describe("chat notices", () => {
  it("the catalog's chat notices are exactly the ones the server writes", () => {
    const clientLabels = new Set(["chat.notice.signIn", "chat.notice.signInHint"]);
    const catalog = Object.fromEntries(Object.entries(zhCatalog).filter(([key]) => key.startsWith("chat.notice.") && !clientLabels.has(key)));
    expect(catalog).toEqual(CHAT_NOTICE);
  });

  it("keeps the Chinese name and adds the code beside it", () => {
    expect(noticeTool("chat.notice.cutOffByRestart", { name: "Scout" }, { ok: true })).toEqual({
      ok: true,
      name: "Scout因重启被打断；正在继续",
      nameCode: "chat.notice.cutOffByRestart",
      nameParams: { name: "Scout" },
    });
    expect(noticeTool("chat.notice.resumingAfterRestart", undefined, { ok: true })).toEqual({
      ok: true, name: "重启后继续", nameCode: "chat.notice.resumingAfterRestart",
    });
  });

  it("codes only the cause of a failed turn, after its marker", () => {
    const tool = failedNoticeTool("chat.notice.stalled", { minutes: 20 });
    expect(tool).toEqual({
      name: "error: 20 分钟没有活动——该轮次已停止",
      ok: false,
      nameCode: "chat.notice.stalled",
      nameParams: { minutes: 20 },
    });
    expect(failedTurnCause(tool.name)).toBe("20 分钟没有活动——该轮次已停止");
  });

  it("scrubs a secret from a failed turn's cause and its params", () => {
    const token = "sk-ant-api03-" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6";
    const tool = failedNoticeTool("chat.notice.stalledCommand", { command: `curl -H "Authorization: Bearer ${token}" https://example.com`, minutes: 120 });
    expect(tool.nameCode).toBe("chat.notice.stalledCommand");
    expect(tool.name).toContain("curl -H");
    expect(JSON.stringify(tool)).not.toContain(token);
  });

  it.each([
    ["server.teammates.resumedQuestion", "已带着Scout的问题继续，正在查看"],
    ["server.teammates.resumedQuestionRestart", "重启后已带着Scout的问题继续，正在查看"],
    ["server.teammates.resumedResults", "已带着Scout的结果继续，正在查看"],
    ["server.teammates.resumedResultsRestart", "重启后已带着Scout的结果继续，正在查看"],
    ["server.teammates.backWithResults", "已带着转交出去的工作回来，正在查看"],
    ["server.teammates.backWithResultsRestart", "重启后已带着转交出去的工作回来，正在查看"],
  ] as const)("words %s in Chinese regardless of stored language", (key, expected) => {
    expect(serverLine(undefined, key, { who: "Scout" })).toBe(expected);
    expect(serverLine("en", key, { who: "Scout" })).toBe(expected);
  });

  it("words interrupted steps in seconds and minutes", () => {
    expect(stoppedLine(45_000)).toBe("为优先回答你，停止了已运行 45 秒的步骤");
    expect(stoppedLine(120_000, "en")).toBe("为优先回答你，停止了已运行 2 分钟的步骤");
  });

  it("uses Chinese for routine holds", () => {
    expect(serverLine("en", "server.routines.held.planCancelled")).toBe(zhCatalog["server.routines.held.planCancelled"]);
  });

  it("recognises both stored and current room holds", () => {
    expect(heldMemberLine("Reviewer")).toBe("Reviewer已暂停（由你停止）。用 @ 提及它，或输入「resume」");
    expect(isHeldMemberLine(heldMemberLine("Reviewer", "en"))).toBe(true);
    expect(isHeldMemberLine("Reviewer is held (stopped by you) — @mention it or say resume")).toBe(true);
  });
});
