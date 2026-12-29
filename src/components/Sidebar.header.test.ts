import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { initialDesktopCapabilities } from "@/lib/desktop";
import { t } from "@/lib/i18n";
import type { SidebarDensity } from "@/lib/sidebar-preferences";
import { StoreProvider } from "@/state/store";

const fixture = vi.hoisted(() => ({
  density: "comfortable" as SidebarDensity,
  advanced: true,
  windowChrome: undefined as "mac-inset" | "win-caption" | "native" | undefined,
  windowFrame: undefined as boolean | undefined,
  hostLabel: undefined as string | undefined,
}));

vi.mock("@/lib/sidebar-preferences", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/sidebar-preferences")>(),
  useSidebarDensity: () => fixture.density,
}));
vi.mock("@/lib/interface-mode", () => ({ useAdvancedMode: () => fixture.advanced, setAdvancedMode: () => {} }));
vi.mock("./DesktopCapabilities", async (importOriginal) => ({
  ...await importOriginal<typeof import("./DesktopCapabilities")>(),
  useDesktopCapabilities: () => {
    const capabilities = initialDesktopCapabilities();
    const host = { ...capabilities.host, label: fixture.hostLabel ?? capabilities.host.label };
    return { capabilities: { ...capabilities, host, windowChrome: fixture.windowChrome, windowFrame: fixture.windowFrame }, ready: true };
  },
}));

import { Sidebar } from "./Sidebar";

const render = (topBar = false, inboxPage = false) => renderToStaticMarkup(
  createElement(StoreProvider, null, createElement(Sidebar, { topBar, inboxPage, open: true, onClose: () => {} })),
);

beforeEach(() => {
  fixture.density = "comfortable";
  fixture.advanced = true;
  fixture.windowChrome = undefined;
  fixture.windowFrame = undefined;
  fixture.hostLabel = undefined;
  vi.stubGlobal("window", { innerWidth: 1280, location: { protocol: "http:", search: "" } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const addLabel = () => `aria-label="${t("sidebar.newOrShare")}"`;
const searchLabel = () => `aria-label="${t("sidebar.searchAria")}"`;

describe("sidebar header", () => {

  it.each(["comfortable", "icons"] as const)("keeps Home and Add without an edge button at %s density in Advanced mode", (density) => {
    fixture.density = density;
    const html = render();
    expect(html).toContain(`aria-label="${t("inbox.panel.title")}"`);
    expect(html).not.toContain(`aria-label="${t("attention.title")}"`);
    expect(html).toContain(addLabel());
    expect(html).not.toContain("data-sidebar-edge-toggle");
  });

  it.each(["comfortable", "icons"] as const)("keeps Home, Add and the resize handle in Simple mode at %s density", (density) => {
    fixture.advanced = false;
    fixture.density = density;
    const html = render();
    expect(html).toContain(`aria-label="${t("inbox.panel.title")}"`);
    expect(html).not.toContain(`aria-label="${t("attention.title")}"`);
    expect(html).toContain(addLabel());
    expect(html).not.toContain("data-sidebar-edge-toggle");
    expect(html).toContain(`aria-label="${t("sidebar.resize")}"`);
  });
});

describe("sidebar top row", () => {
  const desktop = () => vi.stubGlobal("window", {
    innerWidth: 1280,
    location: { protocol: "http:", search: "" },
    ogb: { workspaces: { state: () => new Promise(() => {}), menu: () => Promise.resolve() } },
  });
  const topRow = (html: string) => {
    const start = html.indexOf("data-sidebar-top-row");
    const end = html.indexOf(addLabel());
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    return html.slice(start, end);
  };
  const classesOf = (html: string, attribute: string) => {
    const match = new RegExp(`${attribute}(?:="[^"]*")? class="([^"]*)"`).exec(html);
    expect(match, attribute).not.toBeNull();
    return match![1].split(" ");
  };
  const order = (row: string) => ({
    lights: row.indexOf("data-traffic-light-space"),
    slot: row.indexOf("data-sidebar-top-slot"),
    spacer: row.indexOf("data-sidebar-top-spacer"),
    switcher: row.indexOf('data-workspace-switcher="inline"'),
    buttons: row.indexOf("data-sidebar-top-buttons"),
  });

  it("makes room for macOS traffic lights in the sidebar top row by default and keeps no workspace switcher text at the top", () => {
    fixture.windowChrome = "mac-inset";
    desktop();
    const html = render();
    const row = topRow(html);
    expect(row).toMatch(/^data-sidebar-top-row="true" class="[^"]*\bitems-center\b[^"]*" style="-webkit-app-region:drag;height:38px"/);
    const { lights, slot, switcher, buttons } = order(row);
    expect(lights).toBeGreaterThan(-1);
    expect(slot).toBeGreaterThan(lights);
    expect(switcher).toBe(-1);
    expect(buttons).toBeGreaterThan(slot);
    expect(row.slice(buttons).match(/<button/g)).toHaveLength(1);
    expect(html).not.toContain("Switch server:");
    expect(html).toContain(`title="${t("sidebar.newOrShare")}"`);
    expect(html).toContain('data-sidebar-settings="true"');
  });

  it.each(["mac-inset", "win-caption"] as const)("keeps the brand, search and Add above navigation and Settings below it on %s", (windowChrome) => {
    fixture.advanced = false;
    fixture.windowChrome = windowChrome;
    desktop();
    const html = render();
    const row = topRow(html);
    expect(row).toMatch(/^data-sidebar-top-row="simple"/);
    expect(row).not.toContain("data-workspace-switcher");
    expect(row.includes("data-traffic-light-space")).toBe(windowChrome === "mac-inset");
    expect(row.indexOf("data-sidebar-brand=")).toBeGreaterThan(-1);
    expect(row.indexOf("data-sidebar-top-buttons")).toBeGreaterThan(row.indexOf("data-sidebar-brand="));
    expect(row.indexOf(searchLabel())).toBeGreaterThan(row.indexOf("data-sidebar-top-buttons"));
    expect(html).toContain('data-sidebar-mode-toggle="single"');
    expect(row).not.toContain("data-sidebar-settings");
    const foot = html.slice(html.indexOf('data-glass-bar="bottom"'));
    expect(foot).toContain('data-sidebar-footer="simple"');
    expect(foot).toContain("data-sidebar-account");
    expect(foot).toContain('data-sidebar-settings="true"');
  });

  it.each([["win-caption", "Windows"], ["native", "Linux"]] as const)(
    "keeps the same right-aligned order without traffic lights (%s)",
    (windowChrome, hostLabel) => {
      fixture.windowChrome = windowChrome;
      fixture.hostLabel = hostLabel;
      desktop();
      const html = render();
      const row = topRow(html);
      expect(row).not.toContain("data-traffic-light-space");
      expect(row).not.toContain("bg-[#ff5f57]");
      expect(classesOf(row, "data-sidebar-top-row")).toEqual(expect.arrayContaining(["relative", "h-12", "pl-4", "pr-2"]));
      const { slot, switcher, buttons } = order(row);
      expect(slot).toBeGreaterThan(-1);
      expect(switcher).toBe(-1);
      expect(buttons).toBeGreaterThan(slot);
      expect(html).not.toContain("Switch server:");
    },
  );

  it("reserves space for macOS traffic lights in frameless windows in both modes", () => {
    fixture.windowChrome = "mac-inset";
    fixture.windowFrame = false;
    desktop();
    for (const advanced of [true, false]) {
      fixture.advanced = advanced;
      const row = topRow(render());
      expect(row).toContain("app-region:drag");
      expect(classesOf(row, "data-traffic-light-space")).toEqual(["w-[72px]", "shrink-0"]);
      expect(row.indexOf("data-traffic-light-space")).toBeLessThan(row.indexOf("data-sidebar-brand="));
    }
    fixture.advanced = true;
    fixture.density = "icons";
    expect(classesOf(render(), "data-traffic-light-space")).toEqual(["h-7", "w-full"]);
  });

  it("fits the sidebar top buttons beside thread tabs", () => {
    const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "styles.css"), "utf8");
    expect(css).toContain(':root[data-chat-tabs-frame="simple"] [data-sidebar-top-row="simple"] [data-sidebar-top-buttons] button.size-9 { width: 32px; height: 32px; }');
  });

  it("with the frame turned off on Windows, its own title bar is back: nothing makes room and nothing drags", () => {
    fixture.windowChrome = "native";
    fixture.windowFrame = false;
    fixture.hostLabel = "Windows";
    desktop();
    const row = topRow(render());
    expect(row).not.toContain("data-traffic-light-space");
    expect(row).not.toContain("app-region:drag");
  });

  it("keeps the same macOS rail width with a full or sidebar-only top bar", () => {
    fixture.advanced = false;
    fixture.density = "icons";
    fixture.windowChrome = "mac-inset";
    desktop();
    for (const inboxPage of [false, true]) {
      const html = render(true, inboxPage);
      expect(html).toContain("md:min-w-[76px]");
      expect(html).toContain('aria-valuenow="76"');
    }
  });

  it("collapses Simple mode to a rail: traffic light clearance, search and Add, and Settings + account at the foot", () => {
    fixture.advanced = false;
    fixture.density = "icons";
    fixture.windowChrome = "mac-inset";
    desktop();
    const html = render();
    const top = html.slice(html.indexOf("data-sidebar-top-row"), html.indexOf("data-sidebar-rail-footer"));
    expect(classesOf(top, "data-sidebar-top-row")).toContain("pt-10");
    expect(top).not.toContain("data-sidebar-top-buttons");
    expect(top).not.toContain("data-workspace-switcher");
    expect(top.indexOf(searchLabel())).toBeLessThan(top.indexOf(addLabel()));
    expect(classesOf(top, "data-sidebar-rail-top")).toEqual(expect.arrayContaining(["flex-col", "items-center"]));
    expect(top).toContain("data-sidebar-rail-plus");
    expect(top).toContain('data-navigation-icon="create"');
    const foot = html.slice(html.indexOf("data-sidebar-rail-footer"));
    const at = (marker: string) => {
      const index = foot.indexOf(marker);
      expect(index, marker).toBeGreaterThan(-1);
      return index;
    };
    expect(html).not.toContain("data-sidebar-edge-toggle");
    expect(foot).not.toContain(searchLabel());
    const positions = [
      at('data-sidebar-settings="true"'),
      at("data-sidebar-account"),
    ];
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(foot).not.toContain("data-workspace-switcher");
    expect(foot).not.toContain('data-sidebar-nav="automations"');
    expect(foot).not.toContain('data-sidebar-nav="team-map"');
    expect(html).not.toContain("Switch server:");
    expect(html.split(addLabel())).toHaveLength(2);
  });

  it("stacks the icons rail with traffic light clearance and no top workspace switcher", () => {
    fixture.density = "icons";
    fixture.windowChrome = "mac-inset";
    desktop();
    const html = render();
    const row = topRow(html);
    expect(row).not.toContain("data-workspace-switcher");
    expect(row).not.toContain("data-sidebar-top-spacer");
    expect(classesOf(row, "data-sidebar-top-row")).toEqual(["flex", "items-center", "flex-col", "gap-1", "px-1.5", "pt-3.5", "pb-1"]);
    expect(row).toContain("data-traffic-light-space");
    expect(classesOf(row, "data-sidebar-top-buttons")).toEqual(["relative", "flex", "shrink-0", "items-center", "flex-col", "gap-1"]);
    expect(html).not.toContain("Switch server:");
  });
});

describe("sidebar mode and unified toolbar", () => {
  it.each(["mac-inset", "win-caption", "native"] as const)("leaves the window controls to the unified toolbar on %s", (windowChrome) => {
    fixture.windowChrome = windowChrome;
    fixture.windowFrame = true;
    for (const advanced of [true, false]) {
      fixture.advanced = advanced;
      const html = render(true);
      expect(html).not.toContain("data-traffic-light-space");
      expect(html).not.toContain("data-sidebar-mode-toggle");
      expect(html).not.toContain("data-rail-toggle");
      const search = html.indexOf("data-sidebar-search-item");
      const brand = html.indexOf("data-sidebar-brand=");
      const create = html.indexOf("data-sidebar-new-item");
      expect(search).toBeGreaterThan(-1);
      expect(brand).toBeGreaterThan(search);
      expect(create).toBeGreaterThan(brand);
      expect(html).toContain(`aria-label="${t("sidebar.newAction")}"`);
    }
  });

  it.each([
    ["comfortable", "single", "sidebar.collapseToRail", "false"],
    ["icons", "split", "sidebar.expandToList", "true"],
  ] as const)("announces the layout action in the %s sidebar", (density, mode, label, pressed) => {
    fixture.density = density;
    fixture.advanced = false;
    const html = render();
    const toggle = html.match(/<button[^>]*data-sidebar-mode-toggle="[^"]+"[^>]*>/)?.[0];
    expect(toggle).toContain(`data-sidebar-mode-toggle="${mode}"`);
    expect(toggle).toContain(`aria-label="${t(label)}"`);
    expect(toggle).toContain(`aria-pressed="${pressed}"`);
  });
});

describe("sidebar head and foot", () => {
  it.each([true, false])("puts a single Activity icon immediately before Settings in both densities (advanced %s)", (advanced) => {
    fixture.advanced = advanced;
    for (const density of ["comfortable", "icons"] as const) {
      fixture.density = density;
      const html = render(true);
      expect(html.match(/data-sidebar-activity=/g)).toHaveLength(1);
      expect(html).toMatch(/data-sidebar-activity="".*?data-navigation-icon="activity".*?<\/button><button[^>]*data-sidebar-settings=/);
    }
  });

  it.each(["comfortable", "icons"] as const)(
    "puts search and Automations in the head and keeps the fading list between the head and foot at %s density",
    (density) => {
      fixture.density = density;
      const html = render();
      const at = (marker: string) => {
        const index = html.indexOf(marker);
        expect(index, marker).toBeGreaterThan(-1);
        return index;
      };
      const head = at('data-glass-bar="top"');
      const topRow = at("data-sidebar-top-row");
      const search = at(searchLabel());
      const list = at('data-scroll-fade-frame=""');
      const foot = at('data-glass-bar="bottom"');
      const automations = at('data-sidebar-nav="automations"');
      expect(head).toBeLessThan(topRow);
      expect(topRow).toBeLessThan(search);
      expect(search).toBeLessThan(list);
      expect(list).toBeLessThan(foot);
      expect(search).toBeLessThan(automations);
      expect(automations).toBeLessThan(list);
      expect(html.match(/data-sidebar-nav="automations"/g)).toHaveLength(1);
      expect(html.match(/data-glass-frame=""/g)).toHaveLength(1);
      expect(at("data-glass-frame")).toBeLessThan(head);
    },
  );
});

describe("sidebar foot in Simple mode", () => {
  it("puts the account avatar and Settings button in the foot", () => {
    fixture.advanced = false;
    const html = render();
    const foot = html.slice(html.indexOf('data-glass-bar="bottom"'));
    expect(foot).toContain('data-sidebar-footer="simple"');
    expect(foot).not.toContain('data-sidebar-nav="automations"');
    expect(foot.indexOf("data-sidebar-account")).toBeGreaterThan(-1);
    expect(foot.indexOf("data-sidebar-account")).toBeLessThan(foot.indexOf('data-sidebar-settings="true"'));
  });

  it("keeps one Automations row above the footer and Settings in the footer", () => {
    fixture.advanced = true;
    const html = render();
    expect(html).not.toContain('data-sidebar-nav="routines"');
    expect(html.match(/data-sidebar-nav="automations"/g)).toHaveLength(1);
    expect(html.indexOf('data-sidebar-nav="automations"')).toBeLessThan(html.indexOf('data-glass-bar="bottom"'));
    expect(html.indexOf('data-sidebar-settings="true"')).toBeGreaterThan(html.indexOf('data-glass-bar="bottom"'));
  });
});
