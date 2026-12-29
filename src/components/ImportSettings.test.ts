import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { StoreContext, initialState } from "@/state/store";
import type { SetupDetection } from "../../shared/setup-import";
import { AiAppsImportView, type AiAppsImportViewProps } from "./ImportSettings";
import { SettingsLook } from "./SettingsPrimitives";
import { DataPage } from "./settings/pages/DataPages";

const text = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const FOUND: SetupDetection = {
  skills: [{ name: "pdf", source: "claudeCode" }, { name: "review", source: "codex" }],
  tools: [{ name: "notion", source: "cursor" }],
};
const apps = (overrides: Partial<AiAppsImportViewProps> = {}) => text(renderToStaticMarkup(createElement(AiAppsImportView, {
  local: true, detection: FOUND, chosen: { skills: true, tools: true }, status: "idle", result: null, onChoose: vi.fn(), onBring: vi.fn(), ...overrides,
})));

describe("设置 → 数据 → 导入内容", () => {
  it("shows the AI apps above the backup import row without opening a file picker", () => {
    const value = { state: initialState, dispatch: vi.fn(), flushBotPatches: vi.fn(), refreshInstances: vi.fn(), refreshModels: vi.fn() };
    const markup = renderToStaticMarkup(createElement(StoreContext.Provider, { value },
      createElement(SettingsLook.Provider, { value: true }, createElement(DataPage))));
    expect(markup).toContain('data-import-section="apps"');
    expect(markup).toContain("data-backup-import");
    const shown = text(markup);
    expect(shown).toContain("从你的 AI 应用导入");
    expect(shown.indexOf("导入备份")).toBeGreaterThan(shown.indexOf("从你的 AI 应用导入"));
    expect(markup).not.toContain('type="file"');
  });

  it("offers the welcome step's rows, with its counts, sources and switched-off note", () => {
    const shown = apps();
    expect(shown).toContain("Claude Code、Codex、Cursor、Claude Desktop、Gemini、Hermes Agent 和 OpenClaw");
    expect(shown).toContain("导入的工具默认处于关闭状态；绝不读取登录凭证或历史记录。");
    expect(shown).toContain("2 项，来自 Claude Code和Codex");
    expect(shown).toContain("1 台 MCP 服务器，来自 Cursor");
    expect(shown).toContain("已关闭添加。");
    expect(shown).toContain("导入这些内容");
  });

  it("says what happened: looking, nothing new, not this computer, or the result", () => {
    expect(apps({ detection: undefined })).toContain("正在这台电脑上查找…");
    expect(apps({ detection: { skills: [], tools: [] } })).toContain("你的 AI 应用里没有可导入的新内容。");
    expect(apps({ local: false })).toContain("只有运行 Domi 的那台电脑上的桌面版");
    expect(apps({ detection: "unavailable" })).toContain("当前版本不支持从 AI 应用导入技能和工具。");
    expect(apps({ result: { skills: { added: ["pdf"], present: [], skipped: [], filesLeftOut: 0, review: [] } } })).toContain("已添加 1 个技能。");
  });
});
