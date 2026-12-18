import { describe, expect, it } from "vitest";
import { effectivePlace, isComputerPlace, liveScreenPlace, liveScreenSurface, placeLabelKey, toolPlace } from "./place";
import { toolSurfaceKind } from "../../shared/tool-surface";

describe("where a conversation works", () => {
  it("lets the conversation's pin win over the bot's Works on, except Off", () => {
    expect(effectivePlace({ computer: "cloud" }, { surface: "cloud" })).toBe("cloud");
    expect(effectivePlace({ computer: undefined }, { surface: "cloud" })).toBe("cloud");
    expect(effectivePlace({ computer: "cloud" }, { surface: "local" })).toBe("local");
    expect(effectivePlace({ computer: "off" }, { surface: "cloud" })).toBe("off");
    expect(effectivePlace({ computer: "cloud" }, null)).toBe("cloud");
    expect(effectivePlace({ computer: undefined }, undefined)).toBe("auto");
  });

  it("names places with one label key each", () => {
    expect(placeLabelKey("cloud")).toBe("place.cloud");
    expect(placeLabelKey("auto")).toBe("place.auto");
    expect(isComputerPlace("cloud")).toBe(true);
    expect(isComputerPlace("local")).toBe(true);
    expect(isComputerPlace("auto")).toBe(false);
    expect(isComputerPlace("off")).toBe(false);
  });

  it("knows when a running tool call is using the bot's screen", () => {
    const messages = [
      { id: "old-click", tool: { name: "mcp__computer__click" } },
      { id: "text" },
      { id: "bash", tool: { name: "Bash" } },
      { id: "shot", tool: { name: "mcp__computer__screenshot" } },
      { id: "hotkey", tool: { name: "hotkey" } },
      { id: "done", tool: { name: "mcp__computer__screenshot", ok: true } },
    ];
    expect(liveScreenPlace(messages, new Set(), "cloud")).toBeNull();
    expect(liveScreenPlace(messages, new Set(["bash"]), "cloud")).toBeNull();
    expect(liveScreenPlace(messages, new Set(["bash", "shot"]), "cloud")).toBe("cloud");
    expect(liveScreenPlace(messages, new Set(["shot"]), "local")).toBe("local");
    expect(liveScreenPlace(messages, new Set(["shot"]), "auto")).toBeNull();
    expect(liveScreenPlace(messages, new Set(["text"]), "cloud")).toBeNull();
    expect(liveScreenPlace(messages, new Set(["done", "bash"]), "cloud")).toBeNull();

    expect(liveScreenSurface(messages, new Set(), "cloud")).toBeNull();
    expect(liveScreenSurface(messages, new Set(["bash"]), "cloud")).toBeNull();
    expect(liveScreenSurface(messages, new Set(["bash", "shot"]), "auto")).toBe("computer");
    expect(liveScreenSurface(messages, new Set(["shot"]), "cloud")).toBe("computer");
    expect(liveScreenSurface(messages, new Set(["shot"]), "local")).toBe("computer");
    expect(liveScreenSurface(messages, new Set(["shot"]), "off")).toBeNull();
    expect(liveScreenSurface(messages, new Set(["done", "bash"]), "cloud")).toBeNull();
  });

  it("classifies tool names without guessing computer for unrelated tools", () => {
    expect(toolSurfaceKind("computer__click")).toBe("computer");
    expect(toolSurfaceKind("hotkey")).toBe("computer");
    expect(toolSurfaceKind("Bash")).toBeNull();
    expect(toolSurfaceKind("mcp__agents__list_bots")).toBeNull();
    expect(toolPlace("computer__click", "cloud")).toBe("cloud");
    expect(toolPlace("computer__click", "local")).toBe("local");
    expect(toolPlace("computer__click", "off")).toBeNull();
    expect(toolPlace("Bash", "cloud")).toBeNull();
  });
});
