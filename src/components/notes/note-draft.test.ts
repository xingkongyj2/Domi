import { afterEach, expect, it, vi } from "vitest";
import type { NoteDocument } from "../../../shared/notes";
import { NoteDraft } from "./note-draft";
import { notesApi } from "./notes-api";

const empty: NoteDocument = { id: "note", markdown: "", revision: "r0", updatedAt: 0, title: "" };

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("debounces typing and follows an in-flight save with the newest draft and revision", async () => {
  vi.useFakeTimers();
  const first = Promise.withResolvers<Awaited<ReturnType<typeof notesApi.save>>>();
  const save = vi.spyOn(notesApi, "save").mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce({ id: "note", revision: "r2", updatedAt: 2, title: "Latest" });
  const onSaved = vi.fn();
  const draft = new NoteDraft(empty, onSaved);
  draft.edit("# F");
  draft.edit("# First");
  expect(save).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(400);
  expect(save).toHaveBeenCalledExactlyOnceWith("note", "# First", "r0");
  draft.edit("# Latest");
  draft.flush();
  expect(save).toHaveBeenCalledTimes(1);
  first.resolve({ id: "note", revision: "r1", updatedAt: 1, title: "First" });
  await vi.advanceTimersByTimeAsync(0);
  expect(save).toHaveBeenLastCalledWith("note", "# Latest", "r1");
  expect(draft.getStatus()).toBe("saved");
  expect(onSaved).toHaveBeenLastCalledWith({ id: "note", updatedAt: 2, title: "Latest" });
});
