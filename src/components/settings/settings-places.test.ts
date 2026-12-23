import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";
import zh from "@/locales/zh.json";
import { SETTINGS_PLACES, type SettingsPlace } from "../../../shared/settings-places";
import { SETTINGS_INDEX, SETTINGS_PAGES } from "./settings-index";
import { buildSettingsPlaces, settingsPlacesFile } from "./settings-places";

describe("the places bots cite", () => {
  it("are written out as Settings' own index reads in Chinese (node --experimental-strip-types scripts/gen-settings-places.ts)", () => {
    expect(readFileSync(new URL("../../../shared/settings-places.ts", import.meta.url), "utf8")).toBe(settingsPlacesFile(zh));
  });

  it("hold every page and every row search can open, each once", () => {
    const ids = buildSettingsPlaces(zh).map((place) => place.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([...SETTINGS_PAGES.map((page) => `page:${page.id}`), ...SETTINGS_INDEX.map((entry) => entry.id), "sidebar", "show-helper", "domain", "tianshu-backdrop", "other-assistant-backdrop"]);
  });

  it("names rows by their page, section and label", () => {
    const place = (id: string) => (SETTINGS_PLACES as readonly SettingsPlace[]).find((one) => one.id === id);
    expect(place("keys")).toMatchObject({ path: "设置 → 大模型 → 小助手与图片" });
    expect(place("language")).toBeUndefined();
    expect(place("advanced-mode")).toBeUndefined();
    expect(place("thread-tabs")).toBeUndefined();
  });
});
