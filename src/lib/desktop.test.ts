import { afterEach, describe, expect, it, vi } from "vitest";

function capabilities(): DesktopCapabilities {
  return {
    host: {
      platform: "linux",
      label: "Ubuntu",
      session: "x11",
      packaged: true,
    },
    windowChrome: "native",
  };
}

afterEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
});

describe("desktop capability cache", () => {
  it("does not let an older initial query replace a newer IPC update", async () => {
    let resolveInitial!: (value: DesktopCapabilities) => void;
    const initial = new Promise<DesktopCapabilities>((resolve) => {
      resolveInitial = resolve;
    });
    vi.stubGlobal("window", {
      ogb: {
        platform: "linux",
        getCapabilities: () => initial,
      },
    });
    const desktop = await import("./desktop");
    const pending = desktop.loadDesktopCapabilities();
    const ready = capabilities();

    desktop.cacheDesktopCapabilities(ready);
    resolveInitial(capabilities());

    await expect(pending).resolves.toBe(ready);
    await expect(desktop.loadDesktopCapabilities()).resolves.toBe(ready);
  });
});

describe("the bridge that resets a switch's approval to Ask", () => {
  it("is the desktop's own bridge, except on a paired desktop, where the host takes the switch", async () => {
    const approvals = { setMode: vi.fn() };
    const { askResetBridge } = await import("./desktop");
    vi.stubGlobal("window", { ogb: { approvals } });
    expect(askResetBridge()).toBe(approvals);
    vi.stubGlobal("window", { ogb: { approvals, remoteClient: { active: true } } });
    expect(askResetBridge()).toBeUndefined();
    vi.stubGlobal("window", {});
    expect(askResetBridge()).toBeUndefined();
  });
});

