import { afterEach, expect, it, vi } from "vitest";
import { SETTINGS_PAGES } from "@/components/settings/settings-index";
import { isSettingsPage, readSettingsPosition, rememberSettingsPosition, settingsTab } from "./settings-position";

afterEach(() => vi.unstubAllGlobals());

it("remembers each settings page and its position, including model connection tabs", () => {
  let stored: string | null = null;
  vi.stubGlobal("localStorage", { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; } });
  expect(readSettingsPosition()).toBeNull();
  for (const { id: page } of SETTINGS_PAGES) {
    const position = { page, scrollTop: 142, tab: settingsTab(page, "cli-providers") } as const;
    rememberSettingsPosition(position);
    expect(readSettingsPosition()).toEqual(position);
    expect(position.tab).toBe(page === "ai" ? "cli-providers" : undefined);
  }
});

it("reopens Data when the last page was Import and export", () => {
  vi.stubGlobal("localStorage", { getItem: () => '{"page":"transfer","scrollTop":140}' });
  expect(isSettingsPage("transfer")).toBe(false);
  expect(readSettingsPosition()).toEqual({ page: "data", scrollTop: 0 });
});

it("reopens General when the last visit was to Features", () => {
  vi.stubGlobal("localStorage", { getItem: () => '{"page":"features","scrollTop":85}' });
  expect(isSettingsPage("features")).toBe(false);
  expect(readSettingsPosition()).toEqual({ page: "general", scrollTop: 0 });
});

it("ignores stale pages, invalid offsets and links to individual controls or apps", () => {
  const getItem = vi.fn();
  vi.stubGlobal("localStorage", { getItem });
  getItem.mockReturnValueOnce("{").mockReturnValueOnce('{"page":"desktops","scrollTop":140}');
  expect(readSettingsPosition()).toBeNull();
  expect(readSettingsPosition()).toBeNull();
  getItem.mockReturnValueOnce('{"page":"general","scrollTop":-1,"tab":"notifications"}');
  expect(readSettingsPosition()).toEqual({ page: "general", scrollTop: 0 });
  expect(settingsTab("publishedApps", "app:123")).toBeUndefined();
  expect(settingsTab("ai", "other")).toBeUndefined();
});

it("keeps settings usable when local storage is blocked", () => {
  const blocked = () => { throw new Error("blocked"); };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  expect(readSettingsPosition()).toBeNull();
  expect(() => rememberSettingsPosition({ page: "ai", scrollTop: 0 })).not.toThrow();
});
