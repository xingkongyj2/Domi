import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { setLocale, t } from "@/lib/i18n";
import zh from "@/locales/zh.json";
import { ProviderMark } from "./ProviderIcons";
import { searchSettings } from "./settings/settings-index";
import { StoreProvider } from "@/state/store";

// No DOM here: the screen only asks whether the desktop bridge is there, so an empty window answers as a browser tab
// does.
beforeAll(() => {
  (globalThis as { window?: unknown }).window ??= {};
  // The skin picker reads the attribute main.tsx stamps before first paint.
  (globalThis as { document?: unknown }).document ??= { documentElement: { dataset: {} } };
});

// Analytics (mocked below) boots PostHog on import, which wants a real browser.
vi.mock("@/lib/interface-mode", () => ({ useAdvancedMode: () => true, setAdvancedMode: () => {} }));
vi.mock("@/lib/analytics", () => ({
  analyticsEnabled: () => false,
  setAnalyticsEnabled: () => {},
}));

async function renderSettings(): Promise<string> {
  const { SettingsModal } = await import("./SettingsModal");
  return renderToStaticMarkup(createElement(StoreProvider, null, createElement(SettingsModal)));
}

describe("设置", () => {
  it("uses the plug only for custom API providers", () => {
    const mark = (driverKind: string) => renderToStaticMarkup(createElement(ProviderMark, { driverKind }));
    expect(mark("openai-compat")).toContain("lucide-plug");
    expect(mark("openaiCompat")).toContain("lucide-plug");
    expect(mark("claude")).not.toContain("lucide-plug");
  });

  it("renders Chinese navigation and omits language settings from search", async () => {
    setLocale("en");
    const html = await renderSettings();
    expect(html).toContain(zh["settings.section.general"]);
    expect(html).toContain(zh["settings.section.appearance"]);
    expect(html).toContain('id="app-settings-title" class="sr-only"');
    const ctx = { desktop: true, here: true, home: true, client: false, admin: true, places: false, environments: false, skills: false };
    for (const query of ["语言", "language"]) {
      expect(searchSettings(query, ctx, (entry) => t(entry.labelKey), (page) => t(page.labelKey))).toEqual([]);
    }
  });
});
