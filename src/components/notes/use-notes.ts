import { useCallback, useEffect, useRef, useState } from "react";
import { notePreview, type NoteDocument, type NoteFolderPath, type NoteListing, type NoteSummary } from "../../../shared/notes";
import { NoteDraft } from "./note-draft";
import { notesApi, type NoteEntry, type NoteFile } from "./notes-api";

type NoteSelection = { id: string; draft?: NoteDraft; editorKey?: number; failed?: boolean } | null;
export type NoteTab = { id: string; title: string; folder: NoteFolderPath };
const EMPTY_LISTING: NoteListing = { notes: [], folders: [] };

export class UnsavedNoteError extends Error {}

function folderKey(folder: NoteFolderPath) { return JSON.stringify(folder); }
function draftKey(folder: NoteFolderPath, id: string) { return JSON.stringify([...folder, id]); }

export function useNotes(visible: boolean) {
  const [folder, setFolder] = useState<NoteFolderPath>([]);
  const currentFolder = useRef(folder);
  const [listing, setListing] = useState<NoteListing>(EMPTY_LISTING);
  const [listStatus, setListStatus] = useState<"loading" | "ready" | "error">("loading");
  const [selection, setSelection] = useState<NoteSelection>(null);
  const [tabs, setTabs] = useState<NoteTab[]>([]);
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
    void notesApi.list(folder, request.signal, true).then((next) => {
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

  function putSummary({ id, title, updatedAt }: NoteSummary, directory: NoteFolderPath, markdown: string) {
    setTabs((open) => open.map((tab) => tab.id === id && tab.title !== title ? { ...tab, title } : tab));
    if (folderKey(currentFolder.current) !== folderKey(directory)) return;
    listVersion.current += 1;
    setListing((current) => {
      const notes = [...current.notes.filter((note) => note.id !== id), { id, title, updatedAt, preview: notePreview(markdown) }];
      if (current.order) {
        const order = current.order.includes(id) ? current.order : [...current.order, id];
        return { ...current, notes, order };
      }
      return { ...current, notes: notes.sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)) };
    });
  }

  function show(draft: NoteDraft, title?: string) {
    const { id, folder } = draft;
    setTabs((open) => open.some((tab) => tab.id === id)
      ? open.map((tab) => tab.id === id ? { id, folder, title: title ?? tab.title } : tab)
      : [...open, { id, folder, title: title ?? "" }]);
    setSelection({ id, draft, editorKey: ++selectionVersion.current });
  }

  function activate(note: NoteDocument, directory = folder) {
    const draft = new NoteDraft(note, (summary, markdown) => putSummary(summary, directory, markdown), directory);
    drafts.current.set(draftKey(directory, note.id), draft);
    show(draft, note.title);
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
      show(draft, same ? listing.notes.find((note) => note.id === id)?.title : undefined);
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

  function closeTab(id: string) {
    const index = tabs.findIndex((tab) => tab.id === id);
    setTabs((open) => open.filter((tab) => tab.id !== id));
    if (selection?.id !== id) return;
    const next = tabs[index + 1] ?? tabs[index - 1];
    if (next) select(next.id, next.folder);
    else clearSelection();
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

  async function change<T>(entry: NoteEntry, apply: () => Promise<T>) {
    if (changePending.current || creation.current || currentFolder.current !== folder) throw new Error("Notes are busy");
    changePending.current = true;
    setChanging(true);
    try {
      const affected = Array.from(drafts.current.values()).filter((draft) => {
        if (entry.kind === "note") return draft.id === entry.id && folderKey(draft.folder) === folderKey(folder);
        return inFolder(draft.folder, entry.name);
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

  async function rename(entry: NoteEntry, name: string) {
    const result = await change(entry, () => notesApi.rename(entry, folder, name));
    if ("id" in result) {
      putSummary(result, folder, result.markdown);
      if (selection?.id === result.id) activate(result);
    } else {
      setTabs((open) => open.map((tab) => inFolder(tab.folder, entry.name)
        ? { ...tab, folder: [...folder, result.name, ...tab.folder.slice(folder.length + 1)] } : tab));
    }
  }

  async function move(note: NoteFile, destination: NoteFolderPath) {
    const moved = await change(note, () => notesApi.move(note, folder, destination));
    setTabs((open) => open.map((tab) => tab.id === moved.id ? { ...tab, folder: destination } : tab));
    if (selection?.id === note.id) {
      openFolder(destination);
      putSummary(moved, destination, moved.markdown);
      activate(moved, destination);
    }
  }

  async function reorder(order: string[]) {
    if (changePending.current || creation.current || currentFolder.current !== folder) return false;
    changePending.current = true;
    setReordering(true);
    const previous = listing.order;
    listVersion.current += 1;
    setListing((current) => ({ ...current, order }));
    try {
      await notesApi.reorder(folder, order, previous);
      if (currentFolder.current === folder) return true;
      if (folderKey(currentFolder.current) === folderKey(folder)) reloadList((n) => n + 1);
      return false;
    } catch (error) {
      if (currentFolder.current !== folder) return false;
      setListing((current) => ({ ...current, order: previous }));
      reloadList((n) => n + 1);
      throw error;
    } finally {
      changePending.current = false;
      setReordering(false);
    }
  }

  function inFolder(path: NoteFolderPath, name: string) {
    return path[folder.length] === name && folder.every((part, i) => path[i] === part);
  }

  async function remove(entry: NoteEntry) {
    const { token } = await change(entry, () => notesApi.remove(entry, folder));
    if (entry.kind === "note") closeTab(entry.id);
    else setTabs((open) => open.filter((tab) => !inFolder(tab.folder, entry.name)));
    return async () => {
      await notesApi.restore(folder, token);
      if (folderKey(currentFolder.current) === folderKey(folder)) reloadList((n) => n + 1);
    };
  }

  return { listing, folder, openFolder, createFolder, listStatus, selection, tabs, closeTab, creating, createFailed, select, create, clearSelection,
    actions: { rename, move, remove, changing, reorder, reordering },
    retryList: () => { setListStatus("loading"); reloadList((n) => n + 1); } };
}
