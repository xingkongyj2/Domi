import { describe, expect, it, vi } from "vitest";

import { computerPanelTabs, readComputerPanelView, resolveComputerPanelView, writeComputerPanelView } from "./computer-panel-view";

describe("computer panel view persistence", () => {
  it("falls back safely for stale values or blocked storage", () => {
    expect(readComputerPanelView("sprout", { getItem: () => "unknown" })).toBe("files");
    expect(readComputerPanelView("sprout", { getItem: () => "computer" })).toBe("files");
    expect(readComputerPanelView("sprout", { getItem: () => { throw new Error("blocked"); } })).toBe("files");

    const setItem = vi.fn(() => { throw new Error("blocked"); });
    expect(() => writeComputerPanelView("sprout", "files", { setItem })).not.toThrow();
  });

  it("remembers a bot's routines tab without changing another bot's view", () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    writeComputerPanelView("scout", "routines", storage);
    expect(readComputerPanelView("scout", storage)).toBe("routines");
    expect(readComputerPanelView("other", storage)).toBe("files");
  });

  it("round-trips the Data tab", () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    writeComputerPanelView("scout", "data", storage);
    expect(readComputerPanelView("scout", storage)).toBe("data");
  });
});

describe("computer panel view availability", () => {
  it("lists the tabs the current mode renders", () => {
    expect(computerPanelTabs({ advanced: true })).toEqual(["routines", "data", "files"]);
    expect(computerPanelTabs({ advanced: false })).toEqual(["data", "files"]);
    expect(computerPanelTabs({ advanced: false, androidConnected: true })).toEqual(["data", "files"]);
  });

  it("drops views the current mode does not render", () => {
    expect(resolveComputerPanelView("routines", { advanced: true })).toBe("routines");
    expect(resolveComputerPanelView("routines", { advanced: false })).toBe("files");
    expect(resolveComputerPanelView("computer", { advanced: true })).toBe("files");
    expect(resolveComputerPanelView("android", { advanced: true, androidConnected: true })).toBe("files");
    expect(resolveComputerPanelView("files", { advanced: false })).toBe("files");
  });

  it("keeps a view whose trigger is on the row", () => {
    for (const view of ["files", "data"] as const) {
      expect(resolveComputerPanelView(view, { advanced: true })).toBe(view);
      expect(resolveComputerPanelView(view, { advanced: false })).toBe(view);
    }
  });
});
