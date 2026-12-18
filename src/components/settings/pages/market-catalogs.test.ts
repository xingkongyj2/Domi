import { describe, expect, it } from "vitest";
import { MARKET_ASSISTANTS } from "@/lib/assistant-market";
import { MARKET_SKILLS } from "@/lib/skill-market";
import { parseSkillMd } from "../../../../shared/skill-md";
import en from "@/locales/en.json";
import zh from "@/locales/zh.json";

describe("assistant and skill market catalogs", () => {
  it("defines unique built-in assistants with backend module contracts and localized copy", () => {
    const ids = MARKET_ASSISTANTS.map((item) => item.id);
    const moduleIds = MARKET_ASSISTANTS.map((item) => item.backendModule.moduleId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(moduleIds).size).toBe(moduleIds.length);
    for (const item of MARKET_ASSISTANTS) {
      expect(en[item.nameKey]).toBeTruthy();
      expect(zh[item.nameKey]).toBeTruthy();
      expect(en[item.backendModule.nameKey]).toBeTruthy();
      expect(zh[item.backendModule.nameKey]).toBeTruthy();
      expect(item.backendModule.endpoint).toMatch(/^(GET|POST) \/api\/modules\//);
      expect(item.soul).toContain(item.backendModule.moduleId);
    }
  });

  it("defines valid SKILL.md payloads for every curated skill", () => {
    const slugs = MARKET_SKILLS.map((skill) => skill.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const skill of MARKET_SKILLS) {
      const parsed = parseSkillMd(skill.skillMd);
      expect("error" in parsed).toBe(false);
      if (!("error" in parsed)) {
        expect(parsed.name).toBe(skill.slug);
      }
      expect(en[skill.nameKey]).toBeTruthy();
      expect(zh[skill.nameKey]).toBeTruthy();
    }
  });
});
