// @vitest-environment happy-dom
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLocale } from "@/lib/i18n";
import type { AppSettingsSection } from "@/state/store";

const fx = vi.hoisted(() => ({
  section: "overview" as AppSettingsSection,
  anchor: null as string | null,
  listeners: new Set<() => void>(),
  dispatch: vi.fn(),
  features: {} as Record<string, boolean>,
}));
const { marker } = vi.hoisted(() => ({ marker: (name: string) => () => `MARKER:${name};` }));

vi.mock("@/state/store", async (original) => {
  const actual = await original<typeof import("@/state/store")>();
  const { useSyncExternalStore } = await import("react");
  const subscribe = (listener: () => void) => { fx.listeners.add(listener); return () => { fx.listeners.delete(listener); }; };
  return {
    ...actual,
    api: () => new Promise(() => {}),
    useStore: () => {
      const section = useSyncExternalStore(subscribe, () => fx.section);
      const anchor = useSyncExternalStore(subscribe, () => fx.anchor);
      return { state: { ...actual.initialState, appSettingsSection: section, appSettingsAnchor: anchor, config: { composio: { configured: false }, features: fx.features }, instances: [], bots: [] }, dispatch: fx.dispatch };
    },
  };
});
vi.mock("@/lib/analytics", () => ({ analyticsEnabled: () => false, setAnalyticsEnabled: vi.fn(), track: vi.fn() }));
vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => true }));
vi.mock("../DesktopCapabilities", () => ({ useDesktopCapabilities: () => ({ capabilities: {} }) }));
vi.mock("../EnginesSettings", async (importOriginal) => ({ ...await importOriginal<typeof import("../EnginesSettings")>(), EnginesSettings: marker("engines") }));
vi.mock("../keys/KeysPage", () => ({ KeysPage: marker("keys") }));
vi.mock("../AutomaticRecoverySettings", () => ({ AutomaticRecoverySettings: marker("backup-model") }));
vi.mock("../DecisionModelSettings", () => ({ DecisionModelSettings: marker("routing") }));
vi.mock("../ImageGenerationSettings", () => ({ ImageGenerationSettings: marker("images") }));
vi.mock("../CustomDomainSettings", () => ({ CustomDomainSettings: () => null }));
vi.mock("../WindowPlaceTitle", () => ({ useWindowPlace: () => null, windowPlaceName: () => "This computer" }));

const { SettingsModal } = await import("../SettingsModal");
const { preloadAllSettingsPages } = await import("./pages/SettingsPageBody");
await preloadAllSettingsPages();

let host: HTMLDivElement;
let root: Root;

const field = () => document.querySelector<HTMLInputElement>("[data-settings-search]")!;
const hit = (id: string) => document.querySelector<HTMLButtonElement>(`[data-settings-hit="${id}"]`)!;
const body = () => document.querySelector<HTMLElement>("[data-settings-page-body]")!;
const header = () => document.querySelector<HTMLElement>("[data-settings-header]")!;

function search(value: string) {
  flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field(), value);
    field().dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(() => {
  setLocale("en");
  fx.section = "overview";
  fx.anchor = null;
  fx.features = {};
  fx.dispatch.mockReset();
  fx.dispatch.mockImplementation((action: { type: string; section?: AppSettingsSection; anchor?: string }) => {
    if (action.type === "toggleAppSettings" && action.section) {
      fx.section = action.section;
      fx.anchor = action.anchor ?? null;
    }
    for (const listener of Array.from(fx.listeners)) listener();
  });
  vi.stubGlobal("ogb", undefined);
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  flushSync(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe("settings sections", () => {
  it("opens the requested control from search and keeps all model settings visible", async () => {
    flushSync(() => root.render(createElement(SettingsModal)));
    search("routing");
    flushSync(() => hit("routing").click());
    expect(fx.section).toBe("ai");
    expect(fx.anchor).toBe("routing");
    await vi.waitFor(() => expect(body().textContent).toContain("MARKER:routing;"));
    expect(body().textContent).toContain("MARKER:backup-model;");
    expect(body().textContent).toContain("MARKER:images;");

    search("");
    expect(body().textContent).toContain("MARKER:routing;");
    expect(fx.section).toBe("ai");
  });

  it("opens the General page with language and notifications", async () => {
    flushSync(() => root.render(createElement(SettingsModal)));
    search("general");
    flushSync(() => hit("page:general").click());
    await vi.waitFor(() => expect(body().getAttribute("data-settings-page-body")).toBe("general"));
    expect(header().textContent).toContain("General");
    expect(body().querySelector('[data-settings-block="typing"]')).not.toBeNull();
    expect(body().querySelector('[data-settings-block="notifications"]')).not.toBeNull();
  });

  it("resolves older links to the same setting", async () => {
    fx.section = "decisionModel";
    flushSync(() => root.render(createElement(SettingsModal)));
    await vi.waitFor(() => expect(body().textContent).toContain("MARKER:routing;"));
  });

  it("offers saved steps only on servers that support it", async () => {
    flushSync(() => root.render(createElement(SettingsModal)));
    search("repeat");
    expect(hit("saved-steps")).toBeNull();
    flushSync(() => root.unmount());
    fx.features = { savedStepsHere: true };
    root = createRoot(host);
    flushSync(() => root.render(createElement(SettingsModal)));
    search("repeat");
    flushSync(() => hit("saved-steps").click());
    await vi.waitFor(() => expect(body().querySelector('[data-settings-block="automation"]')?.textContent).toContain("Repeat computer tasks without AI"));
  });
});
