// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
import { initialState, StoreContext } from "@/state/store";
import { fullContext, visiblePages } from "./settings-index";
import { SettingsNav } from "./SettingsNav";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const place = { name: "This computer", kind: "computer" as const, color: null, named: false };
let host: HTMLDivElement;
let root: Root;

const render = (searchOpen = false) => {
  const ctx = fullContext();
  act(() => root.render(createElement(StoreContext.Provider, { value: { state: initialState, dispatch: vi.fn() } as never },
    createElement(SettingsNav, { ctx, place, pages: visiblePages(ctx), current: "appearance", query: "", hits: [], keyHits: [], narrow: false,
      compact: searchOpen, searchOpen, onSearch: vi.fn(), onQuery: vi.fn(), onOpen: vi.fn(), onHit: vi.fn(), onKey: vi.fn(), onClose: vi.fn() }))));
};
const groupPages = (owner: string) => [...host.querySelectorAll(`[data-settings-group="${owner}"] [data-settings-page]`)]
  .map((node) => node.getAttribute("data-settings-page"));

beforeEach(() => {
  setLocale("en");
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "no route" }, { status: 404 })));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe("the settings nav groups", () => {
  it("uses a 16px line icon on every settings page and on search", () => {
    render();
    for (const { id } of visiblePages(fullContext())) {
      const row = host.querySelector(`[data-settings-page="${id}"]`);
      expect(row?.querySelector('svg.lucide[width="16"][height="16"][aria-hidden="true"]'), id).toBeTruthy();
    }
    expect(host.querySelector('[data-navigation-icon="search"].lucide-search')).toBeTruthy();
  });

  it("lists Appearance with the place's pages, right after Features", () => {
    render();
    const pages = groupPages("place");
    expect(pages[0]).toBe("ai");
    expect(pages).not.toContain("overview");
    expect(pages[pages.length - 2]).toBe("features");
    expect(pages[pages.length - 1]).toBe("appearance");
    expect(pages).toEqual(expect.arrayContaining(["bots", "desktops", "data", "publishedApps"]));
    expect(host.querySelector("[data-settings-advanced-switch]")).toBeNull();
    expect(groupPages("app")).toEqual(["app", "general"]);
  });

  it("gives the search button the sole highlight in the compact sidebar while search is open", () => {
    render(true);
    const search = host.querySelector('[aria-expanded="true"]');
    expect(search?.classList.contains("bg-composer")).toBe(true);
    expect(host.querySelector('[data-settings-page][aria-current="page"]')).toBeNull();
  });

  it("separates the groups by the same gap as the rows inside a group", () => {
    render();
    const groups = [...host.querySelectorAll<HTMLElement>("[data-settings-group]")];
    expect(groups.length).toBe(2);
    expect(groups[1]!.className).toContain("mt-0.5");
    expect(groups[1]!.className).not.toContain("mt-4");
    expect(groups[0]!.className).toContain("gap-0.5");
  });
});
