import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { ELEVATED_COMPOSER, ELEVATED_FLOAT } from "@/components/elevated";
import { SIMPLE_COMPOSER, SIMPLE_CONTROL } from "@/components/composer-simple";

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../styles.css"), "utf8");
const squash = (text: string) => text.replace(/\s+/g, " ");
const flat = squash(css);
const sheetmate = css.split(':is([data-skin="sheetmate"]) {')[1].split("}")[0];
const base = css.split(":root {").find((block) => block.split("}")[0].includes("--shadow-float:"))?.split("}")[0];

describe("the composer's lift", () => {
  it("uses the default composer shadow with a softer finish in SheetMate", () => {
    expect(base).toContain("--shadow-composer: 0 2px 8px");
    expect(sheetmate).toContain("--shadow-composer: 0 1px 2px");
  });

  it("puts both modes' composer on it, with the ring kept for hover and focus", () => {
    expect(ELEVATED_COMPOSER.split(" ")).toEqual(expect.arrayContaining(["bg-composer", "ring-[0.5px]", "ring-ink/10", "composer-shell", "shadow-(--shadow-composer)"]));
    expect(SIMPLE_COMPOSER.split(" ")).toEqual(expect.arrayContaining([...ELEVATED_COMPOSER.split(" "), "hover:ring-ink/[0.22]", "focus-within:ring-ink/[0.22]"]));
    expect(SIMPLE_COMPOSER).not.toContain("228_228_228");
  });

  it("drops the resting ring in SheetMate only", () => {
    expect(flat).toContain(':root[data-skin="sheetmate"] .composer-shell:not(:hover, :focus-within) { --tw-ring-color: transparent; }');
    expect(flat.match(/\.composer-shell:not\(:hover, :focus-within\)\s*\{/g)).toHaveLength(1);
  });
});

describe("the chat header's pill and controls", () => {
  it("float on --shadow-float, which only SheetMate fills in", () => {
    expect(ELEVATED_FLOAT.split(" ")).toContain("shadow-(--shadow-float)");
    expect(base).toContain("--shadow-float: 0 0 #0000;");
    expect(sheetmate).toContain("--shadow-float: 0 1px 2px");
  });
});

describe("the composer's round controls", () => {
  it("sit on ink at 6% with an inset 0.5px line of ink at 8%, and keep the tertiary ink", () => {
    expect(SIMPLE_CONTROL.split(" ")).toEqual(expect.arrayContaining(["bg-ink/[0.06]", "inset-ring-[0.5px]", "inset-ring-ink/[0.08]", "text-ink-tertiary"]));
    // `ring-inset` would also read as a ring in the `inset` colour token and hide the ink line, so the inset-ring
    // utilities draw it.
    expect(SIMPLE_CONTROL.split(" ")).not.toContain("ring-inset");
  });
});

describe("a bot's bubble finish", () => {
  it("is a top-lit sheen and three inset half-pixel lines, off on a dark ground", () => {
    expect(flat).toContain(".bubble-finish { background-image: linear-gradient(rgb(255 255 255 / 0.16), transparent); box-shadow: inset 0 0.5px 0 rgb(255 255 255 / 0.16), inset 0 -0.5px 0 rgb(255 255 255 / 0.16), inset 0 0 0 0.5px color-mix(in srgb, var(--color-ink) 6%, transparent); }");
    expect(flat).toContain("@container style(--code-color-scheme: dark) { .bubble-finish { background-image: none; box-shadow: none; } }");
  });
});

describe("press feedback", () => {
  it("shrinks buttons to 98% over 50ms, only when motion is allowed", () => {
    expect(flat).toContain("transition: background-color 120ms ease, color 120ms ease, transform 50ms cubic-bezier(0.165, 0.84, 0.44, 1);");
    expect(flat).toContain('@media (prefers-reduced-motion: no-preference) { :root:not([data-reduced-motion="true"]) :is(.ui-button, .ui-icon-button):not(:disabled):active { transform: scale(0.98); } }');
  });

  it("shrinks the sidebar's bot rows the same way, but not when a button inside the row is pressed", () => {
    expect(flat).toContain('@media (prefers-reduced-motion: no-preference) { :root:not([data-reduced-motion="true"]) [data-sidebar-bot-row]:active:not(:has(button:active)) { scale: 0.98; } }');
    expect(flat).toMatch(/\[data-sidebar-bot-row\] \{ transition-property: [^;]*scale; transition-duration: [^;]*50ms;/);
    expect(flat).toContain(":root[data-reduced-motion=\"true\"] [data-sidebar-bot-row] { transition: none; }");
  });
});
