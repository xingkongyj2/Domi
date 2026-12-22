import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const values = new Map<string, string>();
const os = { dark: false, listeners: new Set<() => void>() };

async function boot() {
  vi.resetModules();
  const skins = await import("./skins");
  skins.applySkinChoice(skins.readSkinChoice());
  return { skin: document.documentElement.dataset.skin, stored: values.get("omb-skin") };
}

function setOsDark(dark: boolean) {
  os.dark = dark;
  for (const listener of os.listeners) listener();
}

beforeEach(() => {
  values.clear();
  os.dark = false;
  os.listeners.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", { documentElement: { dataset: {} as Record<string, string> } });
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() { return query === "(prefers-color-scheme: dark)" && os.dark; },
    addEventListener: (_type: string, listener: () => void) => { os.listeners.add(listener); },
    removeEventListener: (_type: string, listener: () => void) => { os.listeners.delete(listener); },
  }));
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("default skin", () => {
  it("opens a fresh install in SheetMate regardless of the computer setting", async () => {
    expect(await boot()).toEqual({ skin: "sheetmate", stored: "sheetmate" });
    values.clear();
    os.dark = true;
    expect(await boot()).toEqual({ skin: "sheetmate", stored: "sheetmate" });
  });

  it("switches between SheetMate and Midnight when the computer does, while following it", async () => {
    values.set("omb-skin", "system");
    await boot();
    setOsDark(true);
    expect(document.documentElement.dataset.skin).toBe("midnight");
    setOsDark(false);
    expect(document.documentElement.dataset.skin).toBe("sheetmate");
  });

  it("stops following the computer once someone picks a skin", async () => {
    values.set("omb-skin", "system");
    await boot();
    const skins = await import("./skins");
    skins.applySkin("sheetmate");
    setOsDark(true);
    expect(document.documentElement.dataset.skin).toBe("sheetmate");
    expect(values.get("omb-skin")).toBe("sheetmate");
  });

  it("keeps an explicit Midnight choice across launches", async () => {
    values.set("omb-skin", "midnight");
    expect(await boot()).toMatchObject({ skin: "midnight", stored: "midnight" });
  });

  it("uses SheetMate for an earlier install whose saved skin is missing or no longer exists", async () => {
    values.set("omb-installed", "2026-01-01T00:00:00.000Z");
    expect(await boot()).toEqual({ skin: "sheetmate", stored: "sheetmate" });
    values.set("omb-skin", "retired-skin");
    expect(await boot()).toMatchObject({ skin: "sheetmate", stored: "sheetmate" });
  });

  it("always honours a skin someone chose", async () => {
    values.set("omb-skin", "sheetmate");
    expect(await boot()).toMatchObject({ skin: "sheetmate" });
    values.clear();
    values.set("omb-skin", "midnight");
    values.set("omb-advanced-mode", "0");
    expect(await boot()).toMatchObject({ skin: "midnight" });
  });

  it("selects the light theme and SheetMate in Appearance on a fresh install", async () => {
    os.dark = true;
    await boot();
    const [{ SkinPicker }, { ThemeRow }] = await Promise.all([import("@/components/SkinPicker"), import("@/components/ThemeRow")]);
    const picker = renderToStaticMarkup(createElement(SkinPicker));
    const pressed = [...picker.matchAll(/aria-pressed="true"[\s\S]*?<div class="text-\[13px\] font-medium text-ink">([^<]+)</g)].map(([, name]) => name);
    const { t } = await import("@/lib/i18n");
    expect(pressed).toEqual([t("skins.name.sheetmate")]);
    const theme = renderToStaticMarkup(createElement(ThemeRow));
    expect([...theme.matchAll(/aria-checked="true"[^>]*>([^<]+)</g)].map(([, label]) => label)).toEqual([t("settings.theme.light")]);
  });

  it("reports the chosen skin in Settings as a checked radio, not a pressed button", async () => {
    os.dark = true;
    await boot();
    const [{ SkinPicker }, { SettingsLook }] = await Promise.all([import("@/components/SkinPicker"), import("@/components/SettingsPrimitives")]);
    const picker = renderToStaticMarkup(createElement(SettingsLook.Provider, { value: true }, createElement(SkinPicker)));
    const radios = [...picker.matchAll(/<button[^>]*role="radio"[^>]*>/g)].map(([radio]) => radio);
    expect(radios.filter((radio) => radio.includes('aria-checked="true"'))).toHaveLength(1);
    expect(radios.filter((radio) => radio.includes("aria-pressed"))).toEqual([]);
  });
});
