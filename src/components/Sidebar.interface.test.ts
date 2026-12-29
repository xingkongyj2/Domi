// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AppState, Bot, InstanceInfo } from "@/state/store";

vi.mock("./DesktopCapabilities", async (importOriginal) => ({
  ...await importOriginal<typeof import("./DesktopCapabilities")>(),
  useDesktopCapabilities: () => ({ capabilities: { dictation: { available: false }, host: { packaged: true, platform: "other" }, localComputer: { available: false } }, ready: true }),
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/cloud-guest", () => ({ useCanWriteIn: () => true }));

const stored = new Map([["omb-advanced-mode", "0"], ["omb-skin", "midnight"]]);
vi.stubGlobal("localStorage", {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => void stored.set(key, String(value)),
  removeItem: (key: string) => void stored.delete(key),
});
const { Sidebar } = await import("./Sidebar");
const { BotEditorStore, initialState } = await import("@/state/store");
const { setLocale, t } = await import("@/lib/i18n");

const atlas: Bot = {
  id: "atlas", marketAssistantId: "movie-finder", threadId: "loose", name: "Atlas", title: "", description: "", color: "green",
  notifications: true, unread: false, busy: false, messages: [], modelSelection: { instanceId: "test", model: "m" },
};
const state: AppState = {
  ...initialState, connected: true, selectedId: "atlas", activeView: "chat", bots: [atlas],
  instances: [{ instanceId: "test", driverKind: "codex", displayName: "Test", snapshot: { state: "available" } } as InstanceInfo],
};
let root: Root;
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
async function draw(patch: Partial<AppState> = {}, inboxPage = false) {
  const value = { state: { ...state, ...patch }, dispatch: vi.fn(), flushBotPatches: async () => null, refreshInstances: async () => {}, refreshModels: async () => {} };
  flushSync(() => root.render(createElement(BotEditorStore, { value, children: createElement(Sidebar, { open: true, inboxPage, onClose: () => {} }) })));
  await settle();
  return value.dispatch;
}

beforeAll(() => {
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  setLocale("en");
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterAll(() => {
  root.unmount();
  vi.unstubAllGlobals();
});

describe("the full sidebar", () => {
  it("opens the media library from an icon-only shortcut with an accessible name", async () => {
    const dispatch = await draw();
    const link = document.querySelector<HTMLButtonElement>('[data-assistant-workspace-link="atlas"]')!;
    expect(link.textContent).toBe("");
    expect(link.querySelector("svg.lucide-tv-minimal-play")).not.toBeNull();
    expect(link.title).toBe(t("mediaLibrary.title"));
    expect(link.getAttribute("aria-label")).toBe(link.title);
    link.click();
    expect(dispatch).toHaveBeenCalledWith({ type: "showAssistantWorkspace", botId: "atlas" });
  });

  it.each(["inbox", "todos", "chat", "assistant-workspace"] as const)("keeps workspace and More at the end of the assistant row in %s", async (view) => {
    const tasks = ["one", "two", "three"].map((threadId) => ({ threadId, title: threadId, createdAt: 1 }));
    const selected = view === "chat" || view === "assistant-workspace";
    const activeView = view === "inbox" ? "assistant-workspace" : view;
    const dispatch = await draw({ activeView, bots: [{ ...atlas, tasks }] }, view === "inbox");
    const row = document.querySelector<HTMLElement>('[data-sidebar-bot-row="atlas"]')!;
    const actions = row.querySelector<HTMLElement>("[data-sidebar-bot-actions]")!;
    const order = [...actions.children].map((action) => action.hasAttribute("data-bot-new-thread") ? "new"
      : action.hasAttribute("data-assistant-workspace-link") ? "workspace" : action.hasAttribute("data-bot-actions") ? "more" : "unknown");
    expect(order).toEqual(selected ? ["new", "workspace", "more"] : ["workspace", "more"]);
    expect(row.querySelector(".tabular-nums")).toBeNull();
    expect(actions.querySelector(".hidden, .opacity-0")).toBeNull();
    if (selected) {
      const newChat = actions.querySelector<HTMLButtonElement>("[data-bot-new-thread]")!;
      expect(newChat.querySelector("svg.lucide-message-circle")).not.toBeNull();
      newChat.click();
      expect(dispatch).toHaveBeenCalledWith({ type: "newTask", botId: "atlas" });
    }
  });

  it("shows the tools with a saved Simple preference", async () => {
    await draw();
    const home = document.querySelector("[data-sidebar-inbox]")!;
    const icons = document.querySelectorAll("[data-sidebar-inbox] [data-navigation-icon], [data-sidebar-nav] [data-navigation-icon]");
    expect(Array.from(icons, (icon) => icon.getAttribute("data-navigation-icon"))).toEqual(["home", "notes", "todos", "website", "automations"]);
    expect(document.querySelector('[data-sidebar-nav="notes"] .lucide-feather')).not.toBeNull();
    expect(document.querySelector('[data-sidebar-settings] .lucide-settings')).not.toBeNull();
    expect(home.parentElement?.nextElementSibling?.querySelector('[data-sidebar-nav="automations"]')).not.toBeNull();
    expect(document.querySelectorAll('[data-sidebar-nav="todos"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-sidebar-nav="automations"]')).toHaveLength(1);
    expect(document.querySelector('[data-sidebar-nav="websites"]')?.textContent).toBe("我的网站");
  });
});
