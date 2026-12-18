import { afterEach, describe, expect, it, vi } from "vitest";
import { readAdvancedMode } from "./interface-mode";

afterEach(() => vi.unstubAllGlobals());

describe("the full interface", () => {
  it.each([null, "0", "1"])("uses the full interface with a saved mode of %s", (saved) => {
    vi.stubGlobal("localStorage", { getItem: () => saved });
    expect(readAdvancedMode()).toBe(true);
  });

  it("works when storage is unavailable", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(readAdvancedMode()).toBe(true);
  });
});
