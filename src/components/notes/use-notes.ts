import { useCallback, useEffect, useRef, useState } from "react";
import type { NoteDocument, NoteSummary } from "../../../shared/notes";
import { NoteDraft } from "./note-draft";
import { notesApi } from "./notes-api";

type NoteSelection = { id: string; draft?: NoteDraft; failed?: boolean } | null;

export function useNotes(visible: boolean) {
  const [items, setItems] = useState<NoteSummary[]>([]);
  const [listStatus, setListStatus] = useState<"loading" | "ready" | "error">("loading");
  const [selection, setSelection] = useState<NoteSelection>(null);
  const [creating, setCreating] = useState(false);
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
    void notesApi.list(request.signal).then(({ notes }) => {
      if (request.signal.aborted) return;
      if (version !== listVersion.current) {
        reloadList((n) => n + 1);
        return;
      }
      setItems(notes);
      setListStatus("ready");
    }, () => { if (!request.signal.aborted) setListStatus("error"); });
    return () => request.abort();
  }, [visible, listRequest]);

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

  function putSummary(note: NoteSummary) {
    listVersion.current += 1;
    setItems((current) => [...current.filter(({ id }) => id !== note.id), note]
      .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)));
  }

  function activate(note: NoteDocument) {
    const draft = new NoteDraft(note, putSummary);
    drafts.current.set(note.id, draft);
    setSelection({ id: note.id, draft });
  }

  function changeSelection() {
    selectionVersion.current += 1;
    fetchNote.current?.abort();
    selection?.draft?.flush();
  }

  function select(id: string) {
    if (selection?.id === id && !selection.failed) return;
    changeSelection();
    const draft = drafts.current.get(id);
    if (draft && draft.getStatus() !== "saved") {
      setSelection({ id, draft });
      return;
    }
    setSelection({ id });
    const request = new AbortController();
    fetchNote.current = request;
    void notesApi.read(id, request.signal).then((note) => {
      if (!request.signal.aborted) activate(note);
    }, () => { if (!request.signal.aborted) setSelection({ id, failed: true }); });
  }

  function clearSelection() {
    changeSelection();
    setSelection(null);
  }

  async function create(source?: NoteDraft) {
    if (creation.current) return;
    creation.current = true;
    setCreating(true);
    setCreateFailed(false);
    const version = selectionVersion.current;
    const markdown = source?.text ?? "";
    try {
      const note = await notesApi.create(markdown);
      putSummary({ id: note.id, title: note.title, updatedAt: note.updatedAt });
      if (version !== selectionVersion.current || (source && source.text !== markdown)) return;
      changeSelection();
      if (source) drafts.current.delete(source.id);
      activate(note);
    } catch {
      setCreateFailed(true);
    } finally {
      creation.current = false;
      setCreating(false);
    }
  }

  return { items, listStatus, selection, creating, createFailed, select, create, clearSelection,
    retryList: () => { setListStatus("loading"); reloadList((n) => n + 1); } };
}
