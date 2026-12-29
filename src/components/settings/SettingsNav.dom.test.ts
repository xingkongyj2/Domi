// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLocale, t } from "@/lib/i18n";
import { initialState, StoreContext } from "@/state/store";
import { SidebarSimpleNavTop } from "../SidebarSimpleTop";
import { fullContext, visiblePages } from "./settings-index";
import { SettingsNav } from "./SettingsNav";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const place = { name: "This computer", kind: "computer" as const, color: null, named: false };
let host: HTMLDivElement;
let root: Root;

const render = (searchOpen = false, onClose = vi.fn()) => {
  const ctx = fullContext();
  act(() => root.render(createElement(StoreContext.Provider, { value: { state: initialState, dispatch: vi.fn() } as never },
    createElement(SettingsNav, { ctx, place, pages: visiblePages(ctx), current: "appearance", query: "", hits: [], keyHits: [], narrow: false,
      compact: searchOpen, searchOpen, onSearch: vi.fn(), onQuery: vi.fn(), onOpen: vi.fn(), onHit: vi.fn(), onKey: vi.fn(), onClose }))));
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
  it("keeps the same wordmark and underline when switching between workspace and settings actions", () => {
    const showWorkspace = () => act(() => root.render(createElement(SidebarSimpleNavTop, { onSearch: vi.fn(), onCreate: vi.fn() })));
    showWorkspace();
    const title = host.querySelector("[data-sidebar-brand-title]");
    const smile = host.querySelector("[data-sidebar-brand-smile]");
    expect(title).not.toBeNull();
    expect(smile).not.toBeNull();
    act(() => root.render(createElement(SidebarSimpleNavTop, { onCloseSettings: vi.fn() })));
    expect(host.querySelector("[data-sidebar-brand-title]")).toBe(title);
    expect(host.querySelector("[data-sidebar-brand-smile]")).toBe(smile);
    expect(host.querySelector("button")?.textContent).toBe("");
    expect(host.querySelector("button svg.lucide-arrow-left")).not.toBeNull();
    expect(host.querySelector("[data-sidebar-new-item]")).toBeNull();
    showWorkspace();
    expect(host.querySelector("[data-sidebar-brand-title]")).toBe(title);
    expect(host.querySelector("[data-sidebar-brand-smile]")).toBe(smile);
  });

  it.each([false, true])("keeps Close before search in the fixed sidebar header (compact: %s)", (compact) => {
    const onClose = vi.fn();
    render(compact, onClose);
    const header = host.querySelector('[data-glass-bar="top"]')!;
    const first = header.querySelector<HTMLButtonElement>("button, input")!;
    expect(first.getAttribute("aria-label")).toBe(t("settings.close"));
    expect(first.title).toContain("Esc");
    expect(first.textContent).toBe("");
    expect(first.className).not.toMatch(/(?:^|\s)(?:bg-|shadow-)/);
    expect(first.className).toContain("hover:bg-ink/");
    expect(first.classList.contains("size-9")).toBe(true);
    expect(first.querySelector('svg.lucide-arrow-left[aria-hidden="true"]')).not.toBeNull();
    act(() => first.click());
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("uses a 16px line icon on every settings page and on search", () => {
    render();
    for (const { id } of visiblePages(fullContext())) {
      const row = host.querySelector(`[data-settings-page="${id}"]`);
      expect(row?.querySelector('svg.lucide[width="16"][height="16"][aria-hidden="true"]'), id).toBeTruthy();
    }
    expect(host.querySelector('[data-navigation-icon="search"].lucide-search')).toBeTruthy();
  });

  it("lists Appearance after Data and keeps Features out of the sidebar", () => {
    render();
    const pages = groupPages("place");
    expect(pages[0]).toBe("ai");
    expect(pages).not.toContain("overview");
    expect(pages).not.toContain("features");
    expect(pages[pages.length - 2]).toBe("data");
    expect(pages[pages.length - 1]).toBe("appearance");
    expect(pages).toEqual(expect.arrayContaining(["bots", "data", "publishedApps"]));
    expect(pages).not.toContain("desktops");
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
