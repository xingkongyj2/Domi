import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CONTENT_CARD, FLOAT_SURFACE } from "@/components/elevated";
import { HOME_CARD } from "@/components/inbox/home-card";
import { SKIN_IDS } from "./skins";

const src = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = (name: string) => readFileSync(join(src, name), "utf8");
const css = source("styles.css");

describe("workspace surfaces", () => {
  it("gives desktop panes and individual Home cards the same surface", () => {
    const card = css.match(/@utility workspace-card\s*\{([^}]*)\}/)?.[1];
    expect(card).toContain("background-color: var(--color-app)");
    expect(card).toContain("border-radius: var(--radius-2xl)");
    expect(card).toContain("box-shadow: var(--shadow-workspace-panel)");
    const desktop = css.split("@media (min-width: 768px) {")[1].split("\n}")[0];
    expect(desktop).toMatch(/main:not\(\[data-workspace-layout="cards"\]\),\s*[^{}]*aside:not\([^{}]+\)\s*\{\s*@apply workspace-card/);
    expect(HOME_CARD.split(" ")).toContain("workspace-card");
    expect(source("components/inbox/InboxWorkbench.tsx")).toMatch(/data-workspace-layout=\{[^}]*"cards"/);
  });

  it.each(SKIN_IDS)("defines workspace depth for %s", (id) => {
    const skin = css.split(`[data-skin="${id}"] {`)[1].split("}")[0];
    expect(skin).toContain("--shadow-workspace-panel:");
    expect(skin).toContain("--radius-2xl: 16px;");
  });

  it("uses the selected row surface for content groups", () => {
    expect(FLOAT_SURFACE).toContain("bg-composer");
    expect(FLOAT_SURFACE).toContain("shadow-(--shadow-float)");
    expect(CONTENT_CARD).toContain(FLOAT_SURFACE);
    expect(source("components/SidebarNavRow.tsx")).toContain("FLOAT_SURFACE");
    expect(source("components/SettingsPrimitives.tsx")).toContain("CONTENT_CARD");
  });

  it("allows a nested theme only for skin previews", () => {
    const files = readdirSync(join(src, "components"), { recursive: true, encoding: "utf8" });
    const overrides = files.filter((name) => /\.(tsx|css)$/.test(name) && !name.includes(".test.")
      && /\sdata-skin\s*=|\bcolorScheme:\s*["'](?:dark|light)["']|\bcolor-scheme:\s*(?:dark|light)\s*;/.test(source(join("components", name))));
    expect(overrides).toEqual(["SkinPicker.tsx"]);
  });
});
