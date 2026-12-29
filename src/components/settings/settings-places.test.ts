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
    expect(ids).toEqual([...SETTINGS_PAGES.map((page) => `page:${page.id}`), ...SETTINGS_INDEX.map((entry) => entry.id), "sidebar", "show-helper", "server-config", "tianshu-backdrop", "other-assistant-backdrop"]);
  });

  it("names rows by their page, section and label", () => {
    const place = (id: string) => (SETTINGS_PLACES as readonly SettingsPlace[]).find((one) => one.id === id);
    expect(place("providers")?.path).toBe("设置 → 大模型 → 订阅");
    expect(place("page:features")).toBeUndefined();
    expect(place("saved-steps")?.path).toBe("设置 → 通用 → 功能 → 无需 AI 重复电脑操作");
    expect(place("page:desktops")).toBeUndefined();
    expect(place("cli-providers")?.path).toBe("设置 → 大模型 → CLI");
    expect(place("api-providers")?.path).toBe("设置 → 大模型 → API");
    expect(place("page:transfer")).toBeUndefined();
    expect(place("backup-import")?.path).toBe("设置 → 数据 → 导入内容 → 导入备份");
    expect(place("backup-export")?.path).toBe("设置 → 数据 → 导出内容 → 导出完整备份");
    expect(zh["onboarding.import.failed"]).toContain(place("ai-apps")!.path);
    for (const id of ["keys", "backup-model", "routing", "images"]) expect(place(id)).toBeUndefined();
    expect(place("language")).toBeUndefined();
    expect(place("advanced-mode")).toBeUndefined();
    expect(place("thread-tabs")).toBeUndefined();
  });
});
