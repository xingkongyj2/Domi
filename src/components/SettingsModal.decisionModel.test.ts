import { describe, expect, it } from "vitest";
import { t } from "@/lib/i18n";
import { fullContext, resolveSettingsTarget, searchSettings } from "./settings/settings-index";

describe("retired model settings", () => {
  it.each(["decisionModel", "imageGeneration"] as const)("opens %s links without a missing section", (id) => {
    expect(resolveSettingsTarget(id, fullContext())).toEqual({ page: "ai" });
  });

  it.each(["小助手与图片", "图片生成", "分配和提取", "备用模型", "jev", "routing", "backup model"])("removes %s from model search", (query) => {
    const hits = searchSettings(query, fullContext(), (entry) => t(entry.labelKey), (page) => t(page.labelKey));
    expect(hits.some((hit) => hit.entry.page === "ai")).toBe(false);
  });
});
