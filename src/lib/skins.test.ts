import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { SKINS, SKIN_IDS, DEFAULT_SKIN_CHOICE, PRIOR_INSTALL_SKIN, THEME_SKINS, resolveSkin } from "./skins";
import en from "@/locales/en.json";
import zh from "@/locales/zh.json";

const css = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../styles.css"),
  "utf8",
);

const blocks = new Set(
  [...css.matchAll(/\[data-skin="([a-z-]+)"\]/g)].map(([, id]) => id),
);

describe("skins", () => {
  it("gives every registered skin a stylesheet block", () => {
    for (const id of SKIN_IDS) expect(blocks).toContain(id);
  });

  it("keeps the skin catalogs in sync with the picker", () => {
    const taglines = new Set(SKINS.map((skin) => `skins.tagline.${skin.id}`));
    for (const catalog of [en, zh]) {
      expect(new Set(Object.keys(catalog).filter((key) => key.startsWith("skins.tagline.")))).toEqual(taglines);
    }
  });

  it("registers every stylesheet block", () => {
    for (const id of blocks) expect(SKIN_IDS).toContain(id as (typeof SKIN_IDS)[number]);
  });

  it("defines the same tokens in every skin", () => {
    const tokensOf = (id: string) => {
      const body = css.match(new RegExp(`\\[data-skin="${id}"\\]\\s*\\{([^}]*)\\}`))?.[1] ?? "";
      return new Set([...body.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name));
    };
    const reference = tokensOf(PRIOR_INSTALL_SKIN);
    expect(reference.size).toBeGreaterThan(15);
    expect(reference).toContain("--color-composer-ring");
    for (const id of SKIN_IDS) {
      expect([...reference].filter((t) => !tokensOf(id).has(t))).toEqual([]);
    }
  });

  it.each([
    ["sheetmate", "#000000", "#ffffff"],
    ["midnight", "#ffffff", "#000000"],
  ])("pairs solid outlines and interiors in %s", (id, outline, interior) => {
    const body = css.split(`[data-skin="${id}"] {`)[1]?.split("}")[0];
    expect(body).toContain(`--icon-outline: ${outline};`);
    expect(body).toContain(`--icon-interior: ${interior};`);
  });

  it("tints a hovered menu row with ink at 6% in SheetMate and Midnight", () => {
    for (const id of SKIN_IDS) {
      const body = css.match(new RegExp(`\\[data-skin="${id}"\\]\\s*\\{([^}]*)\\}`))?.[1] ?? "";
      const token = (name: string) => body.match(new RegExp(`(?:^|\\s)${name}:\\s*([^;]+);`))?.[1]?.trim();
      expect(token("--color-menu-hover"), id).toBe(`${token("--color-ink")}0f`);
    }
  });

  it("applies the skin palette to the page and syntax highlighting", () => {
    for (const id of SKIN_IDS) {
      const body = css.match(new RegExp(`\\[data-skin="${id}"\\]\\s*\\{([^}]*)\\}`))?.[1] ?? "";
      const scheme = id === "sheetmate" ? "light" : "dark";
      expect(body).toContain(`--code-color-scheme: ${scheme};`);
    }
    expect(css).toMatch(/\.chat-md \.shiki\s*\{\s*color-scheme:\s*var\(--code-color-scheme\);\s*\}/);
    expect(css).toMatch(/^html\s*\{\s*color-scheme:\s*var\(--code-color-scheme\);\s*\}/m);
    expect(css).toMatch(/@supports \(-webkit-touch-callout: none\) \{\s*html\s*\{\s*background-color:\s*var\(--color-app\);\s*\}\s*\}/);
  });

  it("leads with SheetMate and pairs it with Midnight", () => {
    expect(SKIN_IDS).toEqual(["sheetmate", "midnight"]);
    expect(PRIOR_INSTALL_SKIN).toBe("sheetmate");
  });

  it("defaults to SheetMate and pairs SheetMate with Midnight for system theme", () => {
    expect(DEFAULT_SKIN_CHOICE).toBe("sheetmate");
    expect(THEME_SKINS).toEqual({ light: "sheetmate", dark: "midnight" });
    expect(resolveSkin("system", false)).toBe("sheetmate");
    expect(resolveSkin("system", true)).toBe("midnight");
    expect(resolveSkin("sheetmate", true)).toBe("sheetmate");
    expect(resolveSkin("midnight", false)).toBe("midnight");
  });

  it("describes each skin exactly once", () => {
    expect(SKINS.map((s) => s.id).sort()).toEqual([...SKIN_IDS].sort());
    for (const skin of SKINS) {
      expect(skin.name.length).toBeGreaterThan(0);
      expect(skin.tagline.length).toBeGreaterThan(0);
    }
  });
});
