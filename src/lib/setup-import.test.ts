import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/state/store", () => ({ api: vi.fn() }));
import type { SetupDetection } from "../../shared/setup-import";
import { detectSetupWithin, importOutcome, localSetupImport, skillsSummary, toolsSummary, type SetupImportClient } from "./setup-import";

const FOUND: SetupDetection = {
  skills: [{ name: "pdf", source: "claudeCode" }, { name: "review", source: "codex" }],
  tools: [{ name: "notion", source: "cursor" }],
};

function client(detect: SetupImportClient["detect"]): SetupImportClient {
  return { detect, apply: vi.fn() };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("looking for another AI tool's setup without holding up the welcome flow", () => {
  it("answers what was found in time", async () => {
    expect(await detectSetupWithin(client(async () => FOUND)).found).toEqual(FOUND);
  });

  it("settles to nothing for an empty, failed or malformed answer", async () => {
    for (const answer of [
      async () => ({ skills: [], tools: [] }),
      async () => { throw new Error("403"); },
      async () => ({ skills: "pdf" }) as unknown as SetupDetection,
      async () => null as unknown as SetupDetection,
    ]) {
      expect(await detectSetupWithin(client(answer)).found).toBeNull();
    }
  });

  it("gives up at the time box and stops the request", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    const look = detectSetupWithin(client((given) => {
      signal = given;
      return new Promise(() => {});
    }), 2_000);
    let settled = false;
    void look.found.then(() => { settled = true; });
    await vi.advanceTimersByTimeAsync(1_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await look.found).toBeNull();
    expect(signal?.aborted).toBe(true);
  });

  it("stops the request when the flow closes first", () => {
    let signal: AbortSignal | undefined;
    const look = detectSetupWithin(client((given) => {
      signal = given;
      return new Promise(() => {});
    }));
    look.cancel();
    expect(signal?.aborted).toBe(true);
  });

  it("looks only from the desktop app's own window on its own server", () => {
    vi.stubGlobal("window", { ogb: { remoteClient: { active: false } } });
    expect(localSetupImport(false)).toBe(true);
    expect(localSetupImport(true)).toBe(false);
    vi.stubGlobal("window", { ogb: { remoteClient: { active: true } } });
    expect(localSetupImport(false)).toBe(false);
    // A server page the desktop app opened gets a bridge without remoteClient, like a browser.
    vi.stubGlobal("window", { ogb: {} });
    expect(localSetupImport(false)).toBe(false);
    vi.stubGlobal("window", {});
    expect(localSetupImport(false)).toBe(false);
  });
});

describe("what the step says", () => {
  it("counts each kind and names where it came from", () => {
    expect(skillsSummary(FOUND)).toBe("2 项，来自 Claude Code和Codex");
    expect(toolsSummary(FOUND)).toBe("1 台 MCP 服务器，来自 Cursor");
    expect(toolsSummary({ ...FOUND, tools: [
      { name: "a", source: "claudeCode" }, { name: "b", source: "claudeCode" }, { name: "c", source: "claudeDesktop" }, { name: "d", source: "gemini" },
    ] })).toBe("4 台 MCP 服务器，来自 Claude Code、Claude Desktop和Gemini CLI");
    expect(skillsSummary({ ...FOUND, skills: [{ name: "a", source: "hermes" }, { name: "b", source: "openclaw" }] })).toBe("2 项，来自 Hermes Agent和OpenClaw");
  });

  it("sums up in one line, with a note only for what was left out", () => {
    expect(importOutcome({
      skills: { added: ["pdf", "review"], present: [], skipped: [], filesLeftOut: 0, review: [] },
      tools: { added: ["notion"], present: [], skipped: [] },
    })).toEqual({ line: "已添加 2 个技能和1 个工具。", notes: [], done: true });
    expect(importOutcome({ skills: { added: ["pdf"], present: [], skipped: [], filesLeftOut: 0, review: [] } }).line).toBe("已添加 1 个技能。");
    expect(importOutcome({ tools: { added: [], present: ["notion"], skipped: [] } })).toEqual({ line: "这些内容这里本来都有。", notes: [], done: true });
    expect(importOutcome({
      skills: { added: ["pdf", "deploy"], present: [], skipped: [{ name: "review", reason: "conflict" }, { name: "lint", reason: "failed" }], filesLeftOut: 2, review: ["deploy"] },
      tools: { added: ["a", "b", "c", "d"], present: [], skipped: [
        { name: "e", reason: "limit" }, { name: "f", reason: "limit" }, { name: "g", reason: "policy" }, { name: "h", reason: "busy" },
        { name: "github", reason: "conflict" }, { name: "sentry", reason: "failed" },
      ] },
    })).toEqual({
      line: "已添加 2 个技能和4 个工具。",
      done: true,
      notes: [
        "deploy：保持关闭，直到你在机器人的「技能」设置中查看过扫描结果。",
        "已跳过 review：这里已有同名的其他技能。",
        "已跳过 github：这里已有同名的其他 MCP 服务器。",
        "无法导入 lint和sentry。你可以稍后在「设置 → 数据 → 导入内容 → 从你的 AI 应用导入」中重试。",
        "技能文件夹中的大文件和非文本文件已略过。",
        "e和f 未能添加：你的 MCP 服务器列表已满。",
        "你的组织不允许 g。",
        "你的 MCP 服务器正在被更改。请稍后在「应用 → MCP 服务器」中添加 h。",
      ],
    });
  });

  it("never calls it a success when nothing came in because everything failed or was left out", () => {
    expect(importOutcome({
      skills: { added: [], present: [], skipped: [{ name: "pdf", reason: "failed" }], filesLeftOut: 0, review: [] },
      tools: { added: [], present: ["notion"], skipped: [{ name: "linear", reason: "busy" }] },
    })).toMatchObject({ line: "没有添加新内容。", done: false });
  });
});
