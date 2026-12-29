// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import { NotesPage } from "./NotesPage";
import { notesApi } from "./notes-api";

vi.mock("./notes-api", () => ({ notesApi: { list: vi.fn(), read: vi.fn() } }));
vi.mock("./NoteWorkspace", () => ({ NoteWorkspace: () => null }));
vi.mock("./NoteLinks", async () => ({ NoteNavigation: (await import("react")).createContext(null) }));

let container: HTMLDivElement;
let root: Root;
const click = (selector: string) => act(async () => container.querySelector<HTMLButtonElement>(selector)!.click());
const open = () => act(async () => root.render(createElement(NotesPage, { visible: true })));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  vi.mocked(notesApi.list).mockImplementation(async (folder) => {
    if (folder[0] === "Empty") return { folders: [], notes: [] };
    const title = folder.length ? "Inside" : "Outside";
    return {
      folders: folder.length ? [] : ["Work", "Empty"],
      notes: [{ id: title, title, updatedAt: 20, createdAt: 10, sizeBytes: 16 }],
    };
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  localStorage.removeItem("domi.notes.view");
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function expectMascot() {
  const pane = container.querySelector(".notes-document")!;
  const mascot = pane.querySelector('.notes-idle svg.notes-mascot[aria-hidden="true"]');
  expect(mascot?.querySelector('[data-tuanzi-material="fur"] image')?.getAttribute("href")).toBeTruthy();
  expect(pane.querySelector(".notes-view-switch, .notes-list-row")).toBeNull();
}

it("keeps the complete tree on the left and only lists the selected folder on the right", async () => {
  localStorage.setItem("domi.notes.view", "list");
  await open();
  expectMascot();
  expect(container.querySelector("main")?.getAttribute("aria-label")).toBe(t("notes.title"));
  expect(container.querySelector(".tool-page-toolbar h1")).toBeNull();
  expect(container.querySelector(".notes-idle p")?.textContent).toBe(t("notes.noFileOpen"));
  expect(container.querySelector(".notes-idle .sr-only")).toBeNull();
  expect(container.querySelector(".notes-list")?.textContent).toContain("Outside");
  expect(notesApi.read).not.toHaveBeenCalled();
  await click('.notes-list [aria-label="Work"]');
  const pane = container.querySelector(".notes-document")!;
  expect(pane.querySelector(".notes-breadcrumb-current")?.textContent).toBe("Work");
  expect(pane.querySelectorAll(".notes-list-row")).toHaveLength(1);
  expect(pane.textContent).toContain("Inside");
  expect(pane.textContent).not.toContain("Outside");
  expect(pane.querySelector(".notes-metadata")?.textContent).toContain("16 B");
  expect(pane.querySelector("time")?.dateTime).toBe(new Date(10).toISOString());
  await click(".notes-view-switch button");
  expect(pane.querySelectorAll(".notes-card")).toHaveLength(1);
  await click(".notes-breadcrumb button");
  expectMascot();
  expect(pane.querySelector(".notes-breadcrumb")).toBeNull();
  await click('.notes-list [aria-label="Empty"]');
  expectMascot();
  expect(pane.querySelector(".notes-idle p")?.textContent).toBe(t("notes.emptyFolder"));
});

it("shows the notes mascot and keeps creation available in an empty library", async () => {
  vi.mocked(notesApi.list).mockResolvedValue({ folders: [], notes: [] });
  await open();
  expectMascot();
  expect(container.querySelector(".notes-breadcrumb")).toBeNull();
  expect(container.querySelector(".notes-idle p")?.textContent).toBe(t("notes.empty"));
  expect(container.querySelector<HTMLButtonElement>(`[aria-label="${t("notes.new")}"]`)?.disabled).toBe(false);
});
