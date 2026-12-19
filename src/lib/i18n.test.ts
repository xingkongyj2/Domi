import { afterEach, describe, expect, it } from "vitest";

import { applyBrand, DEFAULT_BRAND } from "./brand";
import { hasLocaleKey, setLocale, t, tFromServer } from "./i18n";
import zh from "@/locales/zh.json";

afterEach(() => {
  applyBrand({ brand: DEFAULT_BRAND, source: "default", file: "" });
  setLocale("en");
});

describe("Simplified Chinese copy", () => {
  it("fills the brand and supplied parameters in the catalog", () => {
    setLocale("zh");
    expect(t("routines.runsOn.localHint")).toBe(zh["routines.runsOn.localHint"].replace("{app}", DEFAULT_BRAND.name));
    applyBrand({ brand: { name: "Acme Bots" }, source: "file", file: "/brand.json" });
    expect(t("routines.runsOn.localHint")).toBe(zh["routines.runsOn.localHint"].replace("{app}", "Acme Bots"));
    expect(t("team.moveTo", { name: "调研组" })).toBe(zh["team.moveTo"].replace("{name}", "调研组"));
  });

  it("prefers the Chinese catalog for a known server line with complete parameters", () => {
    setLocale("zh");
    const key = "chat.notice.cutOffByRestart";
    const saved = "Scout was cut off by a restart; resuming";
    expect(hasLocaleKey(key)).toBe(true);
    expect(tFromServer(key, saved, { name: "Scout" })).toBe(zh[key].replace("{name}", "Scout"));
    expect(tFromServer(key, saved)).toBe(saved);
  });

  it.each(["unknown.key", "constructor", "toString", "__proto__"])("keeps server text for unknown key %s", (key) => {
    setLocale("zh");
    expect(hasLocaleKey(key)).toBe(false);
    expect(tFromServer(key, "服务器详情")).toBe("服务器详情");
  });

  it("shows a card that carries only text", () => {
    setLocale("zh");
    expect(tFromServer(undefined, "服务器详情")).toBe("服务器详情");
    expect(tFromServer(undefined, undefined)).toBeUndefined();
  });
});
