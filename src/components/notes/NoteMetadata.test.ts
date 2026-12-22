// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import { NoteMetadata } from "./NoteMetadata";
import { notesApi } from "./notes-api";

vi.mock("./notes-api", () => ({ notesApi: { read: vi.fn() } }));

const props = { id: "details", folder: ["测试"] };
const note = { id: "a", title: "旅行", updatedAt: Date.UTC(2026, 11, 22, 9, 15) };
const createdAt = Date.UTC(2026, 11, 20, 10, 30);
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("IntersectionObserver", undefined);
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("displays zero bytes and the creation timestamp directly from the listing", async () => {
  await act(async () => root.render(createElement(NoteMetadata, {
    ...props, note: { ...note, sizeBytes: 0, createdAt },
  })));
  expect(container.textContent).toContain("0 B");
  expect(container.querySelector("time")?.dateTime).toBe(new Date(createdAt).toISOString());
  expect(container.querySelector("time")?.title).toContain(t("notes.columnCreated"));
  expect(notesApi.read).not.toHaveBeenCalled();
});

it("measures the full UTF-8 document in its own folder and labels a fallback date as modified", async () => {
  vi.mocked(notesApi.read).mockResolvedValueOnce({ ...note, markdown: "海浪🌊", revision: "one" });
  await act(async () => root.render(createElement(NoteMetadata, {
    ...props, note: { ...note, preview: "海" },
  })));
  expect(notesApi.read).toHaveBeenCalledWith(note.id, props.folder, expect.any(AbortSignal));
  expect(container.textContent).toContain("10 B");
  expect(container.querySelector("time")?.dateTime).toBe(new Date(note.updatedAt).toISOString());
  expect(container.querySelector("time")?.title).toContain(t("notes.columnModified"));
});

it("shows the folder count without inventing a creation date when unavailable", async () => {
  await act(async () => root.render(createElement(NoteMetadata, {
    ...props, cover: { name: "资料", count: 3 },
  })));
  expect(container.textContent).toBe(t("notes.count", { count: 3 }));
  expect(container.querySelector("time")).toBeNull();
  expect(notesApi.read).not.toHaveBeenCalled();
});
