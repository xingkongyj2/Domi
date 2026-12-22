import { useCallback, useEffect, useRef, useState } from "react";
import { notePreview, type NoteDocument, type NoteFolderPath, type NoteListing, type NoteSummary } from "../../../shared/notes";
import { NoteDraft } from "./note-draft";
import { notesApi, type NoteEntry, type NoteFile } from "./notes-api";

type NoteSelection = { id: string; draft?: NoteDraft; editorKey?: number; failed?: boolean } | null;
const EMPTY_LISTING: NoteListing = { notes: [], folders: [] };

export class UnsavedNoteError extends Error {}

function folderKey(folder: NoteFolderPath) { return JSON.stringify(folder); }
function draftKey(folder: NoteFolderPath, id: string) { return JSON.stringify([...folder, id]); }
function inFolder(path: NoteFolderPath, parent: NoteFolderPath, name: string) {
  return path[parent.length] === name && parent.every((part, i) => path[i] === part);
}

export function useNotes(visible: boolean) {
  const [folder, setFolder] = useState<NoteFolderPath>([]);
  const currentFolder = useRef(folder);
  const [listing, setListing] = useState<NoteListing>(EMPTY_LISTING);
  const [listStatus, setListStatus] = useState<"loading" | "ready" | "error">("loading");
  const [selection, setSelection] = useState<NoteSelection>(null);
  const [creating, setCreating] = useState(false);
  const [changing, setChanging] = useState(false);
  const [reordering, setReordering] = useState(false);
  const changePending = useRef(false);
  const [createFailed, setCreateFailed] = useState(false);
  const [listRequest, reloadList] = useState(0);
  const drafts = useRef(new Map<string, NoteDraft>());
  const fetchNote = useRef<AbortController | null>(null);
  const creation = useRef(false);
  const selectionVersion = useRef(0);
  const listVersion = useRef(0);

  useEffect(() => {
    if (!visible) return;
    const request = new AbortController();
    const version = listVersion.current;
    void notesApi.list(folder, request.signal, folder.length > 0).then((next) => {
      if (request.signal.aborted || currentFolder.current !== folder) return;
      if (version !== listVersion.current) {
        reloadList((n) => n + 1);
        return;
      }
      setListing(next);
      setListStatus("ready");
    }, () => { if (!request.signal.aborted && currentFolder.current === folder) setListStatus("error"); });
    return () => request.abort();
  }, [visible, listRequest, folder]);

  useEffect(() => {
    for (const [key, draft] of drafts.current) {
      if (draft !== selection?.draft && draft.getStatus() === "saved") drafts.current.delete(key);
    }
  }, [selection, listing]);

  const flushAll = useCallback(() => {
    for (const draft of drafts.current.values()) draft.flush();
  }, []);

  useEffect(() => {
    if (!visible) return;
    const onVisibility = () => { if (document.hidden) flushAll(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flushAll);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flushAll);
      flushAll();
    };
  }, [visible, flushAll]);

  function putSummary({ id, title, updatedAt, createdAt, sizeBytes }: NoteSummary, directory: NoteFolderPath, markdown: string) {
    if (folderKey(currentFolder.current) !== folderKey(directory)) {
      reloadList((n) => n + 1);
      return;
    }
    listVersion.current += 1;
    setListing((current) => {
      const previous = current.notes.find((note) => note.id === id);
      const notes = [...current.notes.filter((note) => note.id !== id), {
        id, title, updatedAt, createdAt: createdAt ?? previous?.createdAt,
        sizeBytes: sizeBytes ?? new Blob([markdown]).size, preview: notePreview(markdown),
      }];
      if (current.order) {
        const order = current.order.includes(id) ? current.order : [...current.order, id];
        return { ...current, notes, order };
      }
      return { ...current, notes: notes.sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)) };
    });
  }

  function activate(note: NoteDocument, directory = folder) {
    const draft = new NoteDraft(note, (summary, markdown) => putSummary(summary, directory, markdown), directory);
    drafts.current.set(draftKey(directory, note.id), draft);
    setSelection({ id: note.id, draft, editorKey: ++selectionVersion.current });
  }

  function changeSelection() {
    selectionVersion.current += 1;
    fetchNote.current?.abort();
    selection?.draft?.flush();
  }

  function select(id: string, directory = folder) {
    const same = folderKey(directory) === folderKey(folder);
    if (same && selection?.id === id && !selection.failed) return;
    if (same) changeSelection();
    else openFolder(directory);
    const draft = drafts.current.get(draftKey(directory, id));
    if (draft && draft.getStatus() !== "saved") {
      setSelection({ id, draft, editorKey: ++selectionVersion.current });
      return;
    }
    setSelection({ id });
    const request = new AbortController();
    fetchNote.current = request;
    void notesApi.read(id, directory, request.signal).then((note) => {
      if (!request.signal.aborted) activate(note, directory);
    }, () => { if (!request.signal.aborted) setSelection({ id, failed: true }); });
  }

  function clearSelection() {
    changeSelection();
    setSelection(null);
  }

  function openFolder(next: NoteFolderPath) {
    if (folderKey(next) === folderKey(currentFolder.current)) {
      clearSelection();
      return;
    }
    currentFolder.current = next;
    clearSelection();
    setFolder(next);
    setListing(EMPTY_LISTING);
    setListStatus("loading");
    setCreateFailed(false);
  }

  async function createFolder(name: string) {
    const created = await notesApi.createFolder(name, folder);
    reloadList((n) => n + 1);
    if (currentFolder.current === folder) openFolder([...folder, created.name]);
  }

  async function create(markdown = "", source?: NoteDraft) {
    if (creation.current) return;
    creation.current = true;
    setCreating(true);
    setCreateFailed(false);
    const version = selectionVersion.current;
    try {
      const note = await notesApi.create(markdown, folder);
      putSummary(note, folder, note.markdown);
      if (version !== selectionVersion.current || (source && source.text !== markdown)) return;
      changeSelection();
      if (source) drafts.current.delete(draftKey(folder, source.id));
      activate(note);
    } catch {
      if (currentFolder.current === folder) setCreateFailed(true);
    } finally {
      creation.current = false;
      setCreating(false);
    }
  }

  async function change<T>(entry: NoteEntry, source: NoteFolderPath, apply: () => Promise<T>) {
    if (changePending.current || creation.current || currentFolder.current !== folder) throw new Error("Notes are busy");
    changePending.current = true;
    setChanging(true);
    try {
      const affected = Array.from(drafts.current.values()).filter((draft) => {
        if (entry.kind === "note") return draft.id === entry.id && folderKey(draft.folder) === folderKey(source);
        return inFolder(draft.folder, source, entry.name);
      });
      const saved = await Promise.all(affected.map((draft) => draft.finishSaving()));
      if (saved.includes(false)) throw new UnsavedNoteError();
      const result = await apply();
      for (const draft of affected) drafts.current.delete(draftKey(draft.folder, draft.id));
      listVersion.current += 1;
      reloadList((n) => n + 1);
      return result;
    } finally {
      setChanging(false);
      changePending.current = false;
    }
  }

  async function rename(entry: NoteEntry, name: string, source = folder) {
    const result = await change(entry, source, () => notesApi.rename(entry, source, name));
    if ("id" in result) {
      if (folderKey(source) !== folderKey(folder)) return;
      putSummary(result, source, result.markdown);
      if (selection?.id === result.id) activate(result, source);
    } else if (inFolder(folder, source, entry.name)) {
      const next = [...source, result.name, ...folder.slice(source.length + 1)];
      if (selection) select(selection.id, next);
      else openFolder(next);
    }
  }

  async function move(note: NoteFile, destination: NoteFolderPath, source = folder) {
    const moved = await change(note, source, () => notesApi.move(note, source, destination));
    if (selection?.id === note.id && folderKey(source) === folderKey(folder)) {
      openFolder(destination);
      putSummary(moved, destination, moved.markdown);
      activate(moved, destination);
    }
  }

  async function reorder(order: string[], source = folder, sourceOrder?: string[]) {
    if (changePending.current || creation.current || currentFolder.current !== folder) return false;
    changePending.current = true;
    setReordering(true);
    const current = folderKey(source) === folderKey(folder);
    const previous = current ? listing.order : sourceOrder;
    listVersion.current += 1;
    if (current) setListing((listing) => ({ ...listing, order }));
    try {
      await notesApi.reorder(source, order, previous);
      if (!current) reloadList((n) => n + 1);
      if (currentFolder.current === folder) return true;
      if (folderKey(currentFolder.current) === folderKey(folder)) reloadList((n) => n + 1);
      return false;
    } catch (error) {
      if (currentFolder.current !== folder) return false;
      if (current) setListing((listing) => ({ ...listing, order: previous }));
      reloadList((n) => n + 1);
      throw error;
    } finally {
      changePending.current = false;
      setReordering(false);
    }
  }

  async function remove(entry: NoteEntry, source = folder) {
    const { token } = await change(entry, source, () => notesApi.remove(entry, source));
    if (entry.kind === "folder" && inFolder(folder, source, entry.name)) openFolder(source);
    if (entry.kind === "note" && selection?.id === entry.id && folderKey(source) === folderKey(folder)) clearSelection();
    return async () => {
      await notesApi.restore(source, token);
      reloadList((n) => n + 1);
    };
  }

  return { listing, folder, openFolder, createFolder, listStatus, listRequest, selection, creating, createFailed, select, create, clearSelection,
    actions: { rename, move, remove, changing, reorder, reordering },
    retryList: () => { setListStatus("loading"); reloadList((n) => n + 1); } };
}
