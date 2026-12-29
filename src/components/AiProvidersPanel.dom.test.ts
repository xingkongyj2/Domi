// @vitest-environment happy-dom
import { createElement, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetEngineInstallJobsForTests, setEngineInstallJob } from "@/state/engine-install";
import type { InstanceInfo } from "@/state/store";
import { SettingsShellContext, type SettingsShell } from "./settings/settings-shell";
import { fullContext } from "./settings/settings-index";

const fixture = vi.hoisted(() => ({
  instances: [] as InstanceInfo[],
  config: {} as Record<string, unknown>,
  dispatch: vi.fn(),
  refreshInstances: vi.fn(async () => {}),
  refreshModels: vi.fn(async () => {}),
  usage: vi.fn(),
  hidden: [] as object[],
}));
vi.mock("@/state/store", async (original) => ({
  ...await original<typeof import("@/state/store")>(),
  api: vi.fn(async (url: string) => {
    if (url.startsWith("/api/plan-usage")) return fixture.usage(url);
    if (url === "/api/instances/hidden") return { instances: fixture.hidden };
    return undefined;
  }),
  useStore: () => ({
    state: { instances: fixture.instances, bots: [], config: fixture.config },
    dispatch: fixture.dispatch,
    refreshInstances: fixture.refreshInstances,
    refreshModels: fixture.refreshModels,
  }),
}));

const { AiProvidersPanel } = await import("./AiProvidersPanel");

const engine = (instanceId: string, driverKind: string, extra: Partial<InstanceInfo> = {}): InstanceInfo => ({
  instanceId, driverKind, displayName: instanceId, cliDefault: instanceId,
  snapshot: { state: "available", authenticated: true }, models: { default: "model", options: [] }, ...extra,
});
const chatgpt = (authenticated: boolean) => engine("chatgpt", "codex", {
  snapshot: { state: "available", authenticated, chatgptPlan: true },
  authentication: { method: "browser-pkce" },
});
const usage = (id: string, used: number) => ({
  id, name: id, plan: "Pro", ok: true, extra: [],
  fiveHour: { available: true, usedPercent: used, remainingPercent: 100 - used, resetsAt: null },
  weekly: { available: false },
});
function Panel() {
  const [anchor, setAnchor] = useState<string | null>(null);
  const value: SettingsShell = {
    anchor, ctx: fullContext(), place: { name: "", kind: "computer", color: null, named: false },
    page: "ai", go: (_page, next) => setAnchor(next ?? null),
  };
  return createElement(SettingsShellContext.Provider, { value }, createElement(AiProvidersPanel));
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  fixture.instances = [];
  fixture.hidden = [];
  fixture.config = {};
  fixture.refreshInstances.mockClear();
  fixture.usage.mockReset().mockResolvedValue({ providers: [] });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  resetEngineInstallJobsForTests();
});
const render = () => flushSync(() => root.render(createElement(Panel)));
const rowKeys = () => [...host.querySelectorAll<HTMLElement>("[data-vendor-row]")].map((row) => row.dataset.vendorRow);
const click = (selector: string) => flushSync(() => document.querySelector<HTMLButtonElement>(selector)!.click());
const tab = (method: string) => click(`[data-settings-block="${method}"]`);
const open = (key: string) => click(`[data-vendor-toggle="${key}"]`);
const close = () => click("[data-dialog-title] button");
const dialog = () => document.body.querySelector("[data-vendor-dialog]")!;
const row = (key: string) => host.querySelector(`[data-vendor-row="${key}"]`)!;

describe("大模型", () => {
  it("separates methods at the top level and opens each setup directly", () => {
    fixture.instances = [engine("claude", "claudeAgent"), chatgpt(false), engine("codex", "codex"),
      engine("antigravity", "antigravityAgent"), engine("kimi", "kimiAgent"), engine("qwen", "qwenAgent")];
    render();
    expect([...host.querySelectorAll('[role="tab"]')].map((item) => item.textContent)).toEqual(["订阅", "CLI", "API"]);
    expect(host.querySelector('[data-settings-block="providers"] svg.lucide-badge-check[aria-hidden="true"]')).not.toBeNull();
    expect(rowKeys()).toEqual(["claude", "chatgpt", "antigravity"]);
    expect(row("chatgpt").textContent).toContain("未登录");
    open("chatgpt");
    expect(dialog().querySelector('[data-account="chatgpt"]')?.textContent).toContain("未登录");
    expect(dialog().querySelector('[role="tablist"], [role="radiogroup"]')).toBeNull();
    close();
    tab("cli-providers");
    expect(rowKeys()).toEqual(["codex", "kimi", "qwen"]);
    open("qwen");
    expect(dialog().querySelector('[data-cli-panel="qwen"]')).toBeTruthy();
    close();
    tab("api-providers");
    expect(rowKeys()).toEqual(["deepseek", "qwenApi", "openaiCompat"]);
    expect(row("qwenApi").textContent).toContain("未设置");
    expect(row("openaiCompat").textContent).toContain("兼容 OpenAI 接口");
    open("qwenApi");
    expect(dialog().querySelector('[data-api-key-input="qwenApi"]')).toBeTruthy();
    expect(dialog().querySelector("[data-cli-panel]")).toBeNull();
  });

  it("keeps first-account sign-in available when only an uninstalled Codex exists", () => {
    fixture.instances = [engine("codex", "codex", { snapshot: { state: "unavailable" } })];
    render();
    open("chatgpt");
    flushSync(() => dialog().querySelector("button")!.click());
    expect(dialog().querySelector('[data-add-account="/api/instances/chatgpt-accounts"]')).toBeTruthy();
    close();
    tab("cli-providers");
    expect(row("codex").textContent).toContain("未安装");
    expect(fixture.usage).not.toHaveBeenCalled();
  });

  it("shows usage under each signed-in account, isolated by instance even for the same driver", async () => {
    fixture.instances = [
      engine("claude", "claudeAgent", { snapshot: { state: "available", authenticated: true, account: { email: "one@example.test" } } }),
      engine("claude-work", "claudeAgent", { displayName: "Work" }), chatgpt(false), engine("codex", "codex"),
    ];
    fixture.usage.mockResolvedValue({ providers: [usage("claude-work", 54), usage("chatgpt", 88), usage("claude", 24), usage("codex", 63)] });
    render();
    await vi.waitFor(() => expect(row("claude").querySelectorAll('[role="meter"]')).toHaveLength(2));
    expect(row("claude").querySelector('[data-plan-account="claude"]')?.textContent).toContain("one@example.test");
    expect(row("claude").querySelector('[data-plan-account="claude"]')?.textContent).toContain("已用 24%");
    expect(row("claude").querySelector('[data-plan-account="claude-work"]')?.textContent).toContain("已用 54%");
    expect(row("chatgpt").querySelector("[data-plan-account]")).toBeNull();
    expect(host.textContent).not.toMatch(/88%|63%/);
    open("claude");
    expect(dialog().querySelectorAll("[data-account]")).toHaveLength(2);
    expect(dialog().textContent).toContain("one@example.test");
    close();
    tab("cli-providers");
    expect(row("codex").textContent).toContain("已用 63%");
    tab("api-providers");
    expect(host.querySelector("[data-plan-account]")).toBeNull();
    expect(fixture.usage).toHaveBeenCalledTimes(1);
  });

  it("refreshes usage after login and discards responses for the previous account", async () => {
    let finish!: (answer: object) => void;
    fixture.usage.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; })).mockResolvedValue({ providers: [usage("chatgpt", 7)] });
    fixture.instances = [chatgpt(true)];
    render();
    fixture.instances = [chatgpt(false)];
    render();
    expect(host.querySelector("[data-plan-account]")).toBeNull();
    fixture.instances = [chatgpt(true)];
    render();
    await vi.waitFor(() => expect(row("chatgpt").textContent).toContain("已用 7%"));
    expect(fixture.usage).toHaveBeenLastCalledWith("/api/plan-usage?refresh=1");
    finish({ providers: [usage("chatgpt", 99)] });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(row("chatgpt").textContent).not.toContain("99%");
  });

  it("keeps errors and model detail scoped to the account and retries together with the status check", async () => {
    fixture.instances = [engine("claude", "claudeAgent"), chatgpt(true)];
    fixture.usage.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ providers: [
      { ...usage("claude", 31), models: [{ name: "Sonnet", windows: [{ label: "Weekly", usedPercent: 42 }] }] },
    ] });
    render();
    await vi.waitFor(() => expect(row("claude").querySelector('[role="alert"]')).toBeTruthy());
    click('button[aria-label="刷新"]');
    await vi.waitFor(() => expect(row("claude").textContent).toContain("已用 31%"));
    expect(fixture.refreshInstances).toHaveBeenCalledWith({ reportErrors: true });
    expect(row("chatgpt").textContent).toContain("暂未提供用量");
    const details = row("claude").querySelector("button[aria-expanded]")!;
    expect(details.getAttribute("aria-expanded")).toBe("false");
    click('[data-plan-account="claude"] button');
    expect(document.getElementById(details.getAttribute("aria-controls")!)?.hidden).toBe(false);
    expect(row("claude").textContent).toContain("已用 42%");
  });

  it("keeps Claude Code credentials and endpoints out of subscription accounts and usage", () => {
    fixture.instances = [engine("claude", "claudeAgent", {
      snapshot: { state: "available", authenticated: true, account: { method: "api-key", email: "private-endpoint.test" } },
    }), engine("claude-work", "claudeAgent")];
    render();
    open("claude");
    expect(dialog().querySelector('[data-account="claude-work"]')).toBeTruthy();
    expect(dialog().querySelector('[data-account="claude"]')).toBeNull();
    close();
    tab("cli-providers");
    expect(rowKeys()).toEqual(["claude"]);
    expect(host.textContent).not.toContain("private-endpoint.test");
    expect(host.querySelector("[data-plan-account]")).toBeNull();
  });

  it("retains live CLI installation progress independently of subscription login", () => {
    fixture.instances = [chatgpt(false), engine("codex", "codex", { snapshot: { state: "unavailable" }, install: { server: { package: "@openai/codex" } } })];
    setEngineInstallJob("codex", { instanceId: "codex", operation: "install", phase: "downloading", percent: 42, startedAt: 1, updatedAt: 2 });
    render();
    expect(row("chatgpt").textContent).not.toContain("42%");
    tab("cli-providers");
    expect(row("codex").textContent).toContain("安装中 42%");
    open("codex");
    expect(dialog().querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBe("42");
  });

  it("keeps saved API keys private and keeps drafts across status updates", () => {
    fixture.config = { deepseek: { configured: true, enabled: true, last4: "abcd", model: "deepseek-flash" } };
    render();
    tab("api-providers");
    expect(row("deepseek").textContent).toContain("管理");
    expect(row("deepseek").textContent).toContain("DeepSeek Flash");
    expect(row("deepseek").textContent).not.toContain("abcd");
    open("openaiCompat");
    const field = dialog().querySelector<HTMLInputElement>("[data-api-url-input]")!;
    flushSync(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "https://example.test");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    fixture.instances = [engine("qwen", "qwenAgent")];
    render();
    expect(dialog().querySelector<HTMLInputElement>("[data-api-url-input]")?.value).toBe("https://example.test");
  });

  it("moves keyboard focus and selects only the visible panel", () => {
    render();
    const key = (key: string) => flushSync(() => host.querySelector('[aria-selected="true"]')!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
    for (const [code, label] of [["ArrowRight", "CLI"], ["End", "API"], ["Home", "订阅"], ["ArrowLeft", "API"]] as const) {
      key(code);
      expect(document.activeElement?.textContent).toBe(label);
      expect(document.activeElement?.getAttribute("aria-selected")).toBe("true");
      expect(host.querySelectorAll('[role="tabpanel"]:not([hidden])')).toHaveLength(1);
    }
  });

  it("offers hidden accounts and CLI tools in the matching method", async () => {
    fixture.hidden = [{ instanceId: "chatgpt", driverKind: "codex", displayName: "ChatGPT" }, { instanceId: "kimi", driverKind: "kimiAgent", displayName: "Kimi" }];
    render();
    await vi.waitFor(() => expect(host.querySelector("[data-settings-fold]")).toBeTruthy());
    click("[data-settings-fold] button");
    expect(host.querySelector("[data-hidden-engine]")?.getAttribute("data-hidden-engine")).toBe("chatgpt");
    tab("cli-providers");
    click("[data-settings-fold] button");
    expect(host.querySelector("[data-hidden-engine]")?.getAttribute("data-hidden-engine")).toBe("kimi");
  });
});
