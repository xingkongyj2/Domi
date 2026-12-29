// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MediaEntry } from "../../../../shared/media-library";
import { t } from "@/lib/i18n";
import { MediaLibraryPage } from "./MediaLibraryPage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function entry(title: string, kind: "movie" | "tv"): MediaEntry {
  return {
    id: title, revision: "1", status: "watchlist", updatedAt: 1, pinned: false, lastQueriedAt: null, progress: null,
    work: {
      title, kind, year: 2026, tmdbId: null, overview: "", poster: null, backdrop: null,
      totalEpisodes: null, lastEpisode: null, nextEpisode: null,
    },
  };
}

const entries = [entry("North", "movie"), entry("South", "tv")];
vi.mock("./media-api", () => ({
  useMediaLibrary: () => ({ snapshot: { entries }, error: null, refresh: vi.fn() }),
}));
vi.mock("@/state/store-select", () => ({ useStoreDispatch: () => vi.fn() }));

let root: Root;
beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  act(() => root.render(createElement(MediaLibraryPage, { botId: "test", reserveCaption: false })));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
});

it("keeps the backdrop, centered actions and keyboard selection in the workspace theme", () => {
  const page = document.querySelector("main")!;
  expect(page.classList.contains("bg-app")).toBe(true);
  expect(page.querySelector(".media-backdrop")).not.toBeNull();
  expect(page.querySelector("header h1")).toBeNull();
  const actions = page.querySelectorAll("header .media-toolbar [data-media-actions] button");
  expect([...actions].map((button) => button.getAttribute("aria-label"))).toEqual([
    t("mediaLibrary.back"), t("mediaLibrary.manual"), t("mediaLibrary.search"),
  ]);
  const first = page.querySelector<HTMLButtonElement>('button[title="North"]')!;
  const second = page.querySelector<HTMLButtonElement>('button[title="South"]')!;
  expect(first.getAttribute("aria-pressed")).toBe("true");
  act(() => { first.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })); });
  expect(document.activeElement).toBe(second);
  expect(second.getAttribute("aria-pressed")).toBe("true");
  const detail = page.querySelector('section[aria-label="South"]')!;
  expect(detail.querySelector("h2")?.textContent).toBe("South");
  act(() => detail.querySelector("button")!.click());
  expect(document.querySelector(".ui-modal[role=dialog]")?.getAttribute("aria-label")).toBe("South");
  expect(document.querySelector("[data-skin]")).toBeNull();
});

it("returns focus after search and filters the shelf through the shared select", () => {
  const toggle = document.querySelector<HTMLButtonElement>('button[aria-controls="media-toolbar-search"]')!;
  act(() => toggle.click());
  const input = document.querySelector<HTMLInputElement>('input[type="search"]')!;
  act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
  expect(document.activeElement).toBe(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  const select = document.querySelector<HTMLSelectElement>("select[data-look=select]")!;
  act(() => {
    select.value = "tv";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(document.querySelector('button[title="North"]')).toBeNull();
  expect(document.querySelector('button[title="South"]')?.getAttribute("aria-pressed")).toBe("true");
  act(() => document.querySelector<HTMLButtonElement>(`button[aria-label="${t("mediaLibrary.manual")}"]`)!.click());
  expect(document.querySelector(".ui-modal select[data-look=select]")).not.toBeNull();
});
