import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PINNED_CIRCLES_KEY, SIDEBAR_TOOLS_LAYOUT_KEY, UNIVERSAL_PINS_KEY } from "./sidebar-preferences";

const values = new Map<string, string>();
const local = {
  getItem: vi.fn((key: string) => values.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
  removeItem: vi.fn((key: string) => { values.delete(key); }),
};

// Each case boots fresh modules over the same storage, as a launch would. simpleOnly false is the switch put back.
async function boot(simpleOnly = true) {
  vi.resetModules();
  vi.doMock("./simple-only", () => ({ SIMPLE_ONLY: simpleOnly }));
  const [look, mode, fonts, width] = await Promise.all([import("./new-look"), import("./interface-mode"), import("./fonts"), import("./chat-width")]);
  look.settleInterfaceMode();
  return { ...look, mode, font: fonts.readFont(), width: width.readChatWidth() };
}

const ADVANCED_PREFS = {
  "omb-font": "serif", "omb-chat-width": "full", "omb-show-threads": "1", "domi.sidebarToolsLayout": "toolbar",
  "domi.pinnedCircles": "1", "domi.universalPins": "1", "omb-show-run-card": "0", "omb-web-panels": "[]",
};
const KEPT = { "omb-skin": "lagoon", "domi.sidebarDensity": "avatars", "omb-drafts": "{}" };

beforeEach(() => {
  values.clear();
  vi.clearAllMocks();
  vi.stubGlobal("localStorage", local);
  vi.stubGlobal("window", new EventTarget());
});

afterEach(() => {
  vi.doUnmock("./simple-only");
  vi.unstubAllGlobals();
});

describe("the move to Simple as the only mode", () => {

  it("owes it where Advanced was the default for an earlier install that never chose", async () => {
    values.set("omb-installed", "2026-01-01T00:00:00.000Z");
    expect((await boot()).newLookDue()).toBe(true);
  });

  it("closes for good, and for the session where storage will not take it", async () => {
    values.set("omb-advanced-mode", "1");
    const look = await boot();
    look.markNewLookSeen();
    expect(look.newLookDue()).toBe(false);
    expect(values.get("omb-new-look")).toBe("seen");
    expect((await boot()).newLookDue()).toBe(false);

    values.set("omb-new-look", "due");
    const blocked = await boot();
    local.setItem.mockImplementationOnce(() => { throw new Error("quota"); });
    blocked.markNewLookSeen();
    expect(blocked.newLookDue()).toBe(false);
    expect(values.get("omb-new-look")).toBe("due");
  });

  it("never throws at boot when storage cannot be read", async () => {
    local.getItem.mockImplementation(() => { throw new Error("blocked"); });
    const look = await boot();
    expect(look.newLookDue()).toBe(false);
    local.getItem.mockImplementation((key: string) => values.get(key) ?? null);
  });

  it("spells out the sidebar's keys as sidebar-preferences.ts names them", async () => {
    const { ADVANCED_ONLY_PREFS } = await import("./new-look");
    expect(ADVANCED_ONLY_PREFS).toEqual(expect.arrayContaining([SIDEBAR_TOOLS_LAYOUT_KEY, PINNED_CIRCLES_KEY, UNIVERSAL_PINS_KEY]));
    expect(ADVANCED_ONLY_PREFS).toEqual(expect.arrayContaining(Object.keys(ADVANCED_PREFS)));
  });
});

describe("with the switch put back", () => {

});

describe("Advanced mode back, as shipped", () => {
  it("ships with the switch off", async () => {
    vi.resetModules();
    expect((await vi.importActual<typeof import("./simple-only")>("./simple-only")).SIMPLE_ONLY).toBe(false);
  });

  it("restores nothing it cannot know: the reset settings stay at their defaults, which Advanced reads as threads shown, and a choice made since stays", async () => {
    values.set("omb-new-look", "seen");
    values.set("domi.universalPins", "true");
    const back = await boot(false);
    expect(back.mode.readAdvancedMode()).toBe(true);
    for (const key of Object.keys(ADVANCED_PREFS).filter((key) => key !== "domi.universalPins")) expect(values.has(key), key).toBe(false);
    expect(values.get("domi.universalPins")).toBe("true");
    expect([back.font, back.width]).toEqual(["skin", "standard"]);
  });

  it("is safe with no record of the move, an unknown one, or storage that cannot be read", async () => {
    expect((await boot(false)).mode.readAdvancedMode(), "a new install").toBe(false);
    expect(values.has("omb-advanced-back")).toBe(false);

    values.clear();
    values.set("omb-new-look", "garbled");
    const unknown = await boot(false);
    expect(unknown.mode.readAdvancedMode()).toBe(false);
    expect(unknown.advancedBackDue()).toBe(false);

    local.getItem.mockImplementation(() => { throw new Error("blocked"); });
    const blocked = await boot(false);
    expect(blocked.advancedBackDue()).toBe(false);
    local.getItem.mockImplementation((key: string) => values.get(key) ?? null);
  });
});
