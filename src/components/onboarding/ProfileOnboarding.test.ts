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
  act(() => host.querySelector<HTMLButtonElement>(".first-meet-pause")!.click());
  expect(stage.dataset.paused).toBe("true");
  expect(stage.dataset.profileOnboarding).toBe(scene);
});

it("keeps a saved avatar when the name is missing", () => {
  profile.avatarUrl = "/saved.webp";
  act(() => root.render(createElement(ProfileOnboarding, { onComplete: vi.fn() })));
  expect(avatar()).toBe(profile.avatarUrl);
  expect(host.querySelector<HTMLButtonElement>("[data-profile-onboarding-submit]")!.disabled).toBe(true);
});
