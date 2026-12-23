// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { Bot } from "@/state/store";

vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => false }));
vi.mock("./bot-settings/useSlackManagement", () => ({ useSlackManagementUrl: () => null }));
vi.mock("./bot-settings/useBotSettingsDerived", () => ({ useBotSettingsDerived: () => ({ patch: vi.fn(), botRoutines: [], activeState: "idle" }) }));
const fixture = vi.hoisted(() => ({ dispatch: vi.fn() }));
vi.mock("@/state/store", async (importOriginal) => {
  const store = await importOriginal<typeof import("@/state/store")>();
  const state = { ...store.initialState, botSettingsSection: "library", botSettingsExpandAccordion: true };
  return { ...store, useStore: () => ({ state, dispatch: fixture.dispatch, flushBotPatches: vi.fn() }) };
});
import { BotSettingsDialog } from "./BotSettingsDialog";
import { DesktopCapabilitiesProvider } from "./DesktopCapabilities";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const bot: Bot = {
  id: "bot-1", name: "Maily", threadId: "bot-1-main", title: "", description: "", soul: "",
  notifications: true, color: "green", unread: false, messages: [],
  modelSelection: { instanceId: "claude", model: "test" },
};
const dialog = () => createElement(DesktopCapabilitiesProvider, null, createElement(BotSettingsDialog, { bot }));

describe("Bot settings tabs", () => {
  it("opens Library links on the dedicated tab", () => {
    const markup = renderToStaticMarkup(dialog());
    expect(markup).toContain('data-panel-tab="library"');
    expect(markup).toContain('data-panel-tabpanel="library"');
    expect(markup).not.toContain('data-bot-settings-section="library"');
  });

  it("keeps quick links above searchable extra settings on Details", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ text: "", skills: [], pages: [], apps: [], files: [] }));
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    try {
      await act(async () => root.render(dialog()));
      expect(host.querySelector('[data-panel-tab="library"]')?.getAttribute("aria-selected")).toBe("true");
      await act(async () => host.querySelector<HTMLButtonElement>('[data-panel-tab="details"]')!.click());
      for (const page of ["memory", "skills", "folder", "routines"]) {
        expect(host.querySelector(`[data-panel-card="keeps"] [data-panel-page="${page}"]`)).toBeTruthy();
      }
      const more = host.querySelector('[data-panel-card="more"]')!;
      const activity = more.querySelector<HTMLButtonElement>('[data-bot-settings-section="activity"] > button')!;
      await act(async () => activity.click());
      expect(activity.getAttribute("aria-expanded")).toBe("true");
      const input = more.querySelector("input")!;
      const history = more.querySelector('[data-bot-settings-section="history"] > button')!.textContent!;
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, history);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(more.querySelectorAll("[data-bot-settings-section]:not([hidden])")).toHaveLength(1);
      expect(more.querySelector('[data-bot-settings-section="history"]')).toBeTruthy();
      await act(async () => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      });
      expect(input.value).toBe("");
      expect(fixture.dispatch).not.toHaveBeenCalledWith({ type: "toggleSettings", open: false });
    } finally {
      await act(async () => root.unmount());
      host.remove();
      vi.unstubAllGlobals();
    }
  });
});
