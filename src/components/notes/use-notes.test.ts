// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { notesApi } from "./notes-api";
import { useNotes } from "./use-notes";

vi.mock("./notes-api", () => ({
  notesApi: { list: vi.fn(), read: vi.fn(), rename: vi.fn(), remove: vi.fn(), move: vi.fn(), save: vi.fn(),
    reorder: vi.fn(), restore: vi.fn() },
}));

let root: Root;
let notes: ReturnType<typeof useNotes>;
function Library() {
  notes = useNotes(true);
  return null;
}

const doc = (id: string) => ({ id, title: id, markdown: "# " + id, updatedAt: 1, revision: "one" });

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.mocked(notesApi.list).mockResolvedValue({ folders: [], notes: [] });
  vi.mocked(notesApi.read).mockImplementation(async (id) => doc(id));
  root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Library)));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("updates the directory size without losing the creation date after autosave", async () => {
  await act(async () => notes.select("a"));
  vi.mocked(notesApi.save).mockResolvedValue({
    id: "a", title: "标题", updatedAt: 99, createdAt: 42, sizeBytes: 8, revision: "two",
  });
  await act(async () => {
    const draft = notes.selection!.draft!;
    draft.edit("# 标题");
    await draft.finishSaving();
  });
  expect(notes.listing.notes[0]).toMatchObject({ title: "标题", createdAt: 42, sizeBytes: 8 });
});

it("keeps the creation date and measures saved Markdown when a save omits file metadata", async () => {
  vi.mocked(notesApi.list).mockResolvedValueOnce({
    folders: [], notes: [{ ...doc("a"), createdAt: 42, sizeBytes: 3 }],
  });
  await act(async () => notes.openFolder(["测试"]));
  await act(async () => notes.select("a"));
  vi.mocked(notesApi.save).mockResolvedValueOnce({ id: "a", title: "", updatedAt: 99, revision: "two" });
  await act(async () => {
    const draft = notes.selection!.draft!;
    draft.edit("海浪🌊");
    await draft.finishSaving();
  });
  expect(notes.listing.notes[0]).toMatchObject({ createdAt: 42, updatedAt: 99, sizeBytes: 10 });
});

it("switches to one note at a time and returns to the folder after deleting it", async () => {
  await act(async () => notes.select("a"));
  const previous = notes.selection!.draft!;
  previous.edit("# saved");
  vi.mocked(notesApi.save).mockResolvedValue({ ...doc("a"), title: "saved" });
  await act(async () => notes.select("b", ["工作"]));
  expect(notesApi.save).toHaveBeenCalledWith("a", "# saved", "one", []);
  expect(notes.selection?.id).toBe("b");
  expect(notes.folder).toEqual(["工作"]);
  vi.mocked(notesApi.remove).mockResolvedValue({ token: "undo" });
  await act(async () => { await notes.actions.remove({ kind: "note", id: "b", name: "b" }); });
  expect(notes.selection).toBeNull();
  expect(notes.folder).toEqual(["工作"]);
});

it("ignores late responses when switching rapidly between notes with identical titles", async () => {
  const slow = Promise.withResolvers<ReturnType<typeof doc>>();
  vi.mocked(notesApi.read).mockReturnValueOnce(slow.promise);
  await act(async () => notes.select("a"));
  await act(async () => notes.select("b"));
  await act(async () => slow.resolve({ ...doc("a"), title: "b" }));
  expect(notes.selection?.draft?.id).toBe("b");
  expect(vi.mocked(notesApi.read).mock.calls[0][2].aborted).toBe(true);
});

it("keeps the current document open when renaming and reordering another branch", async () => {
  await act(async () => notes.select("a", ["工作", "本周"]));
  const draft = notes.selection?.draft;
  const other = { kind: "note", id: "b", name: "b" } as const;
  vi.mocked(notesApi.rename).mockResolvedValue({ ...doc("b"), title: "另一页" });
  await act(async () => notes.actions.rename(other, "另一页", ["阅读"]));
  expect(notesApi.rename).toHaveBeenCalledWith(other, ["阅读"], "另一页");
  await act(async () => { await notes.actions.reorder(["c", "b"], ["阅读"], ["b", "c"]); });
  expect(notesApi.reorder).toHaveBeenCalledWith(["阅读"], ["c", "b"], ["b", "c"]);
  expect(notes.selection?.draft).toBe(draft);
  expect(notes.folder).toEqual(["工作", "本周"]);
});

it("follows renamed ancestors and returns to the surviving parent on deletion", async () => {
  await act(async () => notes.select("a", ["资料", "工作", "本周"]));
  vi.mocked(notesApi.rename).mockResolvedValue({ name: "归档" });
  await act(() => notes.actions.rename({ kind: "folder", name: "工作" }, "归档", ["资料"]));
  expect(notes.folder).toEqual(["资料", "归档", "本周"]);
  expect(notes.selection?.draft?.folder).toEqual(notes.folder);
  vi.mocked(notesApi.remove).mockResolvedValue({ token: "restore" });
  let undo!: () => Promise<void>;
  await act(async () => { undo = await notes.actions.remove({ kind: "folder", name: "归档" }, ["资料"]); });
  expect(notes.folder).toEqual(["资料"]);
  expect(notes.selection).toBeNull();
  await act(undo);
  expect(notesApi.restore).toHaveBeenCalledWith(["资料"], "restore");
});
