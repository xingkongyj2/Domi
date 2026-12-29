// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
import type { AppSettingsSection } from "@/state/store";

const fx = vi.hoisted(() => ({
  section: "overview" as AppSettingsSection,
  anchor: null as string | null,
  listeners: new Set<() => void>(),
  dispatch: vi.fn(),
  features: {} as Record<string, boolean>,
}));

vi.mock("@/state/store", async (original) => {
  const actual = await original<typeof import("@/state/store")>();
  const { useSyncExternalStore } = await import("react");
  const subscribe = (listener: () => void) => { fx.listeners.add(listener); return () => { fx.listeners.delete(listener); }; };
  return {
    ...actual,
    api: () => new Promise(() => {}),
    useStore: () => {
      const section = useSyncExternalStore(subscribe, () => fx.section);
      const anchor = useSyncExternalStore(subscribe, () => fx.anchor);
      return { state: { ...actual.initialState, appSettingsSection: section, appSettingsAnchor: anchor, config: { composio: { configured: false }, features: fx.features }, instances: [], bots: [] }, dispatch: fx.dispatch };
    },
  };
});
vi.mock("@/lib/analytics", () => ({ analyticsEnabled: () => false, setAnalyticsEnabled: vi.fn(), track: vi.fn() }));
vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => true }));
vi.mock("../DesktopCapabilities", () => ({ useDesktopCapabilities: () => ({ capabilities: {} }) }));
vi.mock("../CustomDomainSettings", () => ({ CustomDomainSettings: () => null }));
vi.mock("../WindowPlaceTitle", () => ({ useWindowPlace: () => null, windowPlaceName: () => "This computer" }));

const { SettingsModal } = await import("../SettingsModal");
const { preloadAllSettingsPages } = await import("./pages/SettingsPageBody");
await preloadAllSettingsPages();

let host: HTMLDivElement;
let root: Root;

const field = () => document.querySelector<HTMLInputElement>("[data-settings-search]")!;
const hit = (id: string) => document.querySelector<HTMLButtonElement>(`[data-settings-hit="${id}"]`)!;
const body = () => document.querySelector<HTMLElement>("[data-settings-page-body]")!;
const header = () => document.querySelector<HTMLElement>("[data-settings-header]")!;

function search(value: string) {
  flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field(), value);
    field().dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(() => {
  setLocale("en");
  fx.section = "overview";
  fx.anchor = null;
  fx.features = {};
  fx.dispatch.mockReset();
  fx.dispatch.mockImplementation((action: { type: string; section?: AppSettingsSection; anchor?: string }) => {
    if (action.type === "toggleAppSettings" && action.section) {
      fx.section = action.section;
      fx.anchor = action.anchor ?? null;
    }
    for (const listener of Array.from(fx.listeners)) listener();
  });
  vi.stubGlobal("ogb", undefined);
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe("settings sections", () => {
  it("keeps New website in the settings toolbar only on the website list", () => {
    fx.section = "publishedApps";
    flushSync(() => root.render(createElement(SettingsModal)));
    expect(header().querySelector("[data-new-website]")?.textContent).toBe("新建网站");
    expect(body().querySelector("[data-new-website]")).toBeNull();
    flushSync(() => host.querySelector<HTMLButtonElement>('[data-settings-page="data"]')!.click());
    expect(header().querySelector("[data-new-website]")).toBeNull();
  });

  it("selects a method from search, including when already on the models page", async () => {
    flushSync(() => root.render(createElement(SettingsModal)));
    for (const [query, id] of [["DeepSeek", "api-providers"], ["Codex", "cli-providers"], ["订阅", "providers"]] as const) {
      search(query);
      flushSync(() => hit(id).click());
      expect(fx.section).toBe("ai");
      expect(fx.anchor).toBe(id);
      await vi.waitFor(() => expect(body().querySelector('[aria-selected="true"]')?.getAttribute("data-settings-block")).toBe(id));
    }
    search("");
    expect(body().querySelectorAll('[role="tab"]')).toHaveLength(3);
    expect(body().textContent).not.toMatch(/小助手与图片|备用模型|分配和提取|图片生成|方案用量/);
  });

  it("opens both import and export search results on Data alongside storage and cleanup", () => {
    flushSync(() => root.render(createElement(SettingsModal)));
    expect(host.querySelector('[data-settings-page="transfer"]')).toBeNull();
    search("导入导出");
    expect(hit("page:transfer")).toBeNull();
    for (const id of ["bring-in", "take-out"]) {
      expect(hit(id).textContent).toContain("数据");
      flushSync(() => hit(id).click());
      expect(fx.section).toBe("data");
      expect(fx.anchor).toBe(id);
    }
    expect(header().querySelector("h2.sr-only")?.textContent).toBe("数据");
    expect(Array.from(body().querySelectorAll("h3"), (heading) => heading.textContent))
      .toEqual(["存储", "事件记录清理", "导入内容", "导出内容", "数据清空"]);
    for (const selector of ["[data-import-section=apps]", "[data-backup-import]", "[data-backup-export]", "[data-data-reset]"]) {
      expect(body().querySelectorAll(selector)).toHaveLength(1);
    }
  });

  it.each([["import", "bring-in"], ["backups", "take-out"]] as const)("opens the %s shortcut in Data", (section, block) => {
    fx.section = section;
    flushSync(() => root.render(createElement(SettingsModal)));
    expect(body().getAttribute("data-settings-page-body")).toBe("data");
    expect(body().querySelector("[data-settings-highlight]")?.getAttribute("data-settings-block")).toBe(block);
  });

  it("opens General with typing, notifications and feature switches", async () => {
    fx.features = { skillBurger: false, suggestedReplies: true };
    flushSync(() => root.render(createElement(SettingsModal)));
    search("general");
    flushSync(() => hit("page:general").click());
    await vi.waitFor(() => expect(body().getAttribute("data-settings-page-body")).toBe("general"));
    expect(header().textContent).toContain("通用");
    expect(body().querySelector('[data-settings-block="typing"]')).not.toBeNull();
    expect(body().querySelector('[data-settings-block="notifications"]')).not.toBeNull();
    const group = body().querySelector('[data-settings-block="features"]')!;
    expect(group.querySelector("h3")?.textContent).toBe("功能");
    expect(group.querySelector('[data-feature-switch="skillBurger"]')?.getAttribute("aria-checked")).toBe("false");
    expect(group.querySelector('[data-feature-switch="suggestedReplies"]')?.getAttribute("aria-checked")).toBe("true");
    search("自启动");
    expect(hit("always-on")).toBeNull();
  });

  it("finds the feature group and its switches in General, refreshing Open at login after Auto start changes", async () => {
    fx.features = { skillBurger: true, suggestedReplies: false };
    let login = false;
    vi.stubGlobal("ogb", {
      openAtLogin: { state: async () => ({ available: true, on: login }) },
      alwaysOnHome: {
        state: async () => ({ on: false }),
        set: async (on: boolean) => { login = on; return { on }; },
      },
      routines: { wakeState: async () => ({ keepAwake: true, onBattery: true }) },
    });
    flushSync(() => root.render(createElement(SettingsModal)));
    for (const [query, id] of [["功能", "features"], ["技能录制", "skill-burger-switch"], ["团子追问", "suggested-replies"],
      ["保持唤醒", "keep-awake"], ["自启动", "always-on"]] as const) {
      search(query);
      expect(hit("page:features")).toBeNull();
      expect(hit(id).textContent).toContain("通用");
      flushSync(() => hit(id).click());
      expect(fx.section).toBe("general");
      expect(fx.anchor).toBe("features");
    }
    const loginSwitch = () => body().querySelector('[data-settings-block="startup"] [role="switch"]');
    await vi.waitFor(() => expect(loginSwitch()?.getAttribute("aria-checked")).toBe("false"));
    expect(body().querySelector('[data-feature-switch="keepAwake"]')?.getAttribute("aria-checked")).toBe("true");
    flushSync(() => body().querySelector<HTMLButtonElement>('[data-feature-switch="autoStart"]')!.click());
    await vi.waitFor(() => expect(loginSwitch()?.getAttribute("aria-checked")).toBe("true"));
  });

  it("resolves older links to the same setting", async () => {
    fx.section = "decisionModel";
    flushSync(() => root.render(createElement(SettingsModal)));
    await vi.waitFor(() => expect(body().querySelector('[aria-selected="true"]')?.textContent).toBe("订阅"));
  });

  it("offers saved steps only on servers that support it", async () => {
    flushSync(() => root.render(createElement(SettingsModal)));
    search("repeat");
    expect(hit("saved-steps")).toBeNull();
    flushSync(() => root.unmount());
    fx.features = { savedStepsHere: true };
    root = createRoot(host);
    flushSync(() => root.render(createElement(SettingsModal)));
    search("repeat");
    flushSync(() => hit("saved-steps").click());
    expect(fx.section).toBe("general");
    expect(fx.anchor).toBe("saved-steps");
    await vi.waitFor(() => expect(body().querySelector('[data-settings-block="saved-steps"]')?.textContent).toContain("无需 AI 重复电脑操作"));
  });
});
