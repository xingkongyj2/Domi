import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n";
import { openSetupFor } from "./keys/key-focus";
import { fullContext, resolveSettingsTarget, searchSettings } from "./settings/settings-index";

describe("model connection destinations", () => {
  it.each([
    ["订阅", "providers"], ["订阅登录", "providers"], ["ChatGPT", "providers"], ["Claude", "providers"],
    ["CLI", "cli-providers"], ["Codex", "cli-providers"], ["Kimi", "cli-providers"],
    ["API key", "api-providers"], ["DeepSeek", "api-providers"], ["千问", "api-providers"],
    ["自定义", "api-providers"], ["base URL", "api-providers"],
  ])("finds the matching tab for %s", (query, anchor) => {
    const hits = searchSettings(query, fullContext(), (entry) => t(entry.labelKey), (page) => t(page.labelKey));
    expect(hits[0]?.entry).toMatchObject({ page: "ai", anchor });
  });

  it("opens the API tab from a key link", () => {
    expect(resolveSettingsTarget("connections", fullContext())).toEqual({ page: "ai", anchor: "api-providers" });
  });

  it("routes a model picker's CLI setup to the right tab", () => {
    expect(openSetupFor({ instanceId: "codex", driverKind: "codex" })).toMatchObject({ section: "engines", anchor: "cli-providers" });
    expect(openSetupFor({ instanceId: "chatgpt-work", driverKind: "codex" })).not.toHaveProperty("anchor");
  });
});
