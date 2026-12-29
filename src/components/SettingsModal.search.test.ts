// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import { readSettingsPosition } from "@/lib/settings-position";

const fixture = vi.hoisted(() => ({ dispatch: vi.fn(), scrolled: [] as Element[], section: "overview" }));
vi.mock("@/lib/scroll-within", () => ({ scrollWithin: (_scroller: unknown, target: Element) => { fixture.scrolled.push(target); }, scrollParent: () => null }));
vi.mock("@/state/store", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/state/store")>(),
  api: vi.fn(async () => ({})),
  useStore: () => ({
    state: { appSettingsSection: fixture.section, instances: [], bots: [], config: { features: {}, composio: { mode: "self" }, rooms: { turnTimeoutMinutes: 5 } }, appSettingsCloudLink: 0, appSettingsPhonePairing: 0 },
    dispatch: fixture.dispatch,
    refreshInstances: vi.fn(),
  }),
}));
vi.mock("@/lib/analytics", () => ({ analyticsEnabled: () => false, setAnalyticsEnabled: vi.fn() }));
vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => null }));
vi.mock("./DesktopCapabilities", () => ({ useDesktopCapabilities: () => ({ capabilities: { host: {} } }) }));
vi.mock("./SidebarProfileMenu", async (importOriginal) => ({ ...await importOriginal<typeof import("./SidebarProfileMenu")>(), useServerUpdateItem: () => null }));
for (const [path, name] of [
  ["./EnginesSettings", "EnginesSettings"], ["./RemoteComputerSection", "RemoteComputerSection"], ["./PhoneDevicesSection", "PhoneDevicesSection"],
  ["./ServerPairingCard", "ServerPairingCard"], ["./LocalComputerSection", "LocalComputerSection"], ["./CloudAccountSettings", "CloudAccountSettings"],
  ["./PeopleSection", "PeopleSection"], ["./ActivitySection", "ActivitySection"], ["./UsageSection", "UsageSection"], ["./ImportSettings", "ImportSettings"],
  ["./CustomDomainSettings", "CustomDomainSettings"], ["./VaultSettings", "VaultSettings"], ["./PlanUsage", "PlanUsageSummary"],
] as const) vi.doMock(path, async (importOriginal) => ({ ...await importOriginal<Record<string, unknown>>(), [name]: () => null }));

const { SettingsModal } = await import("./SettingsModal");
let host: HTMLDivElement;
let root: Root;
const scrolled = fixture.scrolled;

beforeEach(async () => {
  vi.clearAllMocks();
  fixture.section = "overview";
  localStorage.clear();
  scrolled.length = 0;
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  flushSync(() => root.render(createElement(SettingsModal)));
});

afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const search = () => document.querySelector<HTMLInputElement>("[data-settings-search]")!;
const type = (value: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search(), value);
  flushSync(() => search().dispatchEvent(new Event("input", { bubbles: true })));
};

describe("Settings search", () => {
  it.each([{ key: "/" }, { key: "f", metaKey: true }, { key: "f", ctrlKey: true }])("focuses search only on request with %o", (shortcut) => {
    expect(document.activeElement).toBe(document.querySelector('[data-settings-page][aria-current="page"]'));
    flushSync(() => window.dispatchEvent(new KeyboardEvent("keydown", { ...shortcut, bubbles: true, cancelable: true })));
    expect(document.activeElement).toBe(search());
  });

  it("lists rows with where they live, the place's or the app's own name first", () => {
    type("notifications");
    const first = document.querySelector<HTMLButtonElement>("[data-settings-hit]")!;
    expect(first.getAttribute("data-settings-hit")).toBe("notifications");
    expect(first.textContent).toContain(t("settings.section.general"));
  });

  it("opens a matching control on its page", () => {
    type(t("settings.threads.title"));
    const hit = document.querySelector<HTMLButtonElement>('[data-settings-hit="parallel"]')!;
    flushSync(() => hit.click());
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "toggleAppSettings", open: true, section: "bots", anchor: "parallel" });
  });

  it("says plainly when nothing matches, without linking out to an external Help Center", () => {
    type("zzqx");
    const noMatch = document.querySelector("[data-settings-no-match]")!;
    expect(noMatch.textContent).toContain(t("settings.noMatch", { query: "zzqx" }));
    expect(noMatch.querySelector("a")).toBeNull();
    expect(document.querySelector("[data-settings-hit]")).toBeNull();
  });

  it("puts the nav back when the search is cleared", () => {
    type("appearance");
    expect(document.querySelector("[data-settings-results]")).not.toBeNull();
    type("");
    expect(document.querySelector('[data-settings-page="appearance"]')).not.toBeNull();
  });

  it("restores the last scroll position without reopening search or carrying over the query", () => {
    const pane = () => host.querySelector<HTMLElement>("[data-settings-scroll]")!;
    pane().scrollTop = 245;
    search().focus();
    type("appearance");
    flushSync(() => root.render(null));
    expect(readSettingsPosition()).toEqual({ page: "ai", scrollTop: 245 });
    flushSync(() => root.render(createElement(SettingsModal)));
    expect(pane().scrollTop).toBe(245);
    expect(search().value).toBe("");
    expect(document.activeElement).not.toBe(search());
  });
});
