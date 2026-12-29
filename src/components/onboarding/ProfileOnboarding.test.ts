// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ProfileOnboarding } from "./ProfileOnboarding";

const profile = vi.hoisted(() => ({ name: "", avatarUrl: "" }));
vi.mock("@/state/store", () => ({ useStore: () => ({ state: { config: { profile } }, dispatch: vi.fn() }) }));
vi.mock("@/components/WindowCaptionButtons", () => ({ WindowOverlayChrome: () => null }));
vi.mock("@/components/SidebarSimpleTop", () => ({ DomiWordmark: () => null }));
vi.mock("@/components/ProfileSettings", () => ({ profilePhotoFileProblem: vi.fn(), profilePhotoSizeProblem: vi.fn() }));

let host: HTMLDivElement;
let root: Root;
const avatar = () => host.querySelector<HTMLImageElement>("[data-profile-avatar-stage] img")!.getAttribute("src");

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  profile.avatarUrl = "";
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  [0.12, "sunlight", 2],
  [0.82, "group", 4],
] as const)("keeps the selected scene for the whole form (draw %s)", (draw, scene, count) => {
  const random = vi.spyOn(Math, "random").mockReturnValue(draw);
  act(() => root.render(createElement(ProfileOnboarding, { onComplete: vi.fn() })));
  const stage = host.querySelector<HTMLElement>("[data-profile-onboarding]")!;
  expect(stage.dataset.profileOnboarding).toBe(scene);
  expect(stage.querySelectorAll(".first-meet-friend")).toHaveLength(count);

  random.mockReturnValue(1 - draw);
  const original = avatar();
  act(() => host.querySelector<HTMLButtonElement>("[data-profile-avatar-next]")!.click());
  expect(avatar()).not.toBe(original);
  expect(stage.querySelector(".first-meet-pause")).toBeNull();
  expect(stage.dataset.profileOnboarding).toBe(scene);
});

it("previews a Domi avatar only after confirmation and keeps the scene", () => {
  act(() => root.render(createElement(ProfileOnboarding, { onComplete: vi.fn() })));
  const before = avatar();
  const scene = host.querySelector("[data-profile-onboarding]");
  const open = host.querySelector<HTMLButtonElement>("[data-profile-avatar-stage]")!;
  const options = () => [...document.querySelectorAll<HTMLButtonElement>("[data-settings-dialog] [aria-pressed]")];
  act(() => open.click());
  expect(options()).toHaveLength(12);
  const portraits = options().map((button) => button.querySelector("img")!.getAttribute("src"));
  expect(new Set(portraits).size).toBe(12);
  for (const portrait of portraits) expect(portrait).toMatch(/\/portraits\/\w+\.webp$/);
  expect(new Set(options().map((button) => button.getAttribute("aria-label"))).size).toBe(12);
  expect(options()[0].getAttribute("aria-pressed")).toBe("true");
  act(() => options()[2].click());
  expect(avatar()).toBe(before);
  act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true })); });
  expect(options()).toHaveLength(0);
  expect(avatar()).toBe(before);
  act(() => open.click());
  const next = options()[4].querySelector("img")!.getAttribute("src");
  act(() => options()[4].click());
  act(() => document.querySelector<HTMLButtonElement>("[data-profile-avatar-confirm]")!.click());
  expect(avatar()).toBe(next);
  expect(avatar()).not.toBe(before);
  expect(host.querySelector("[data-profile-onboarding]")).toBe(scene);
  expect(document.querySelector("[data-settings-dialog]")).toBeNull();
});

it("keeps a saved avatar when the name is missing", () => {
  profile.avatarUrl = "/saved.webp";
  act(() => root.render(createElement(ProfileOnboarding, { onComplete: vi.fn() })));
  expect(avatar()).toBe(profile.avatarUrl);
  expect(host.querySelector<HTMLButtonElement>("[data-profile-onboarding-submit]")!.disabled).toBe(true);
});
