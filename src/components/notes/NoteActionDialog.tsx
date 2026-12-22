import { ChevronRight, Folder } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { t } from "@/lib/i18n";
import { ApiError } from "@/state/api";
import { MAX_NOTE_TITLE_LENGTH, validNoteFolderName, validNoteTitle, type NoteFolderPath } from "../../../shared/notes";
import { notesApi, type NoteEntry, type NoteFile } from "./notes-api";
import { NotesBreadcrumb } from "./NotesBreadcrumb";
import { UnsavedNoteError, type useNotes } from "./use-notes";

export type NoteDialog = { type: "move"; entry: NoteFile } | { type: "rename"; entry: NoteEntry };

function NoteDestination({ folder, onOpen, onReady }: {
  folder: NoteFolderPath;
  onOpen: (path: NoteFolderPath) => void;
  onReady: (ready: boolean) => void;
}) {
  const [folders, setFolders] = useState<string[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const request = new AbortController();
    setFolders(undefined);
    setFailed(false);
    void notesApi.list(folder, request.signal).then((result) => {
      if (request.signal.aborted) return;
      setFolders(result.folders);
      onReady(true);
    }, () => { if (!request.signal.aborted) setFailed(true); });
    return () => request.abort();
  }, [folder, attempt, onReady]);

  function browse(path: NoteFolderPath) {
    onReady(false);
    onOpen(path);
    list.current?.focus();
  }

  return (
    <div>
      <NotesBreadcrumb folder={folder} onOpen={browse} />
      <div ref={list} tabIndex={-1} className="mt-2 h-48 max-h-[40dvh] overflow-y-auto rounded-xl border border-hairline p-1.5 text-[13px] text-ink-secondary">
        {failed ? (
          <div role="alert" className="flex flex-wrap items-center gap-2 p-2">
            {t("notes.listError")}
            <button type="button" className="ui-button" onClick={() => setAttempt((n) => n + 1)}>{t("notes.retry")}</button>
          </div>
        ) : !folders?.length ? (
          <p role="status" className="p-2">{t(folders ? "notes.noFolders" : "notes.loading")}</p>
        ) : folders.map((name) => (
          <button type="button" key={name} className="notes-list-row notes-folder-row" onClick={() => browse([...folder, name])}>
            <Folder size={16} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate" dir="auto">{name}</span>
            <ChevronRight size={16} className="rtl:rotate-180" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function NoteActionDialog({ dialog, source, actions, onClose }: {
  dialog: NoteDialog;
  source: NoteFolderPath;
  actions: ReturnType<typeof useNotes>["actions"];
  onClose: () => void;
}) {
  const modal = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const headingId = useId();
  const [name, setName] = useState(dialog.entry.name);
  const [destination, setDestination] = useState<NoteFolderPath>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const moving = dialog.type === "move";
  const folder = dialog.entry.kind === "folder";
  const sameDirectory = source.length === destination.length && source.every((part, i) => part === destination[i]);
  const disabled = actions.changing || (moving ? !ready || sameDirectory : !name.trim() || name.trim() === dialog.entry.name);
  const close = () => { if (!actions.changing) onClose(); };
  useModalDialog(modal, close);
  useEffect(() => { input.current?.select(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const value = name.trim();
    if (!moving && !(folder ? validNoteFolderName(value) : validNoteTitle(value))) {
      setError(t(folder ? "notes.folderNameError" : "notes.changeError"));
      return;
    }
    setError("");
    try {
      if (dialog.type === "move") await actions.move(dialog.entry, destination, source);
      else await actions.rename(dialog.entry, value, source);
      onClose();
    } catch (cause) {
      if (cause instanceof UnsavedNoteError) setError(t("notes.unsaved"));
      else if (cause instanceof ApiError && cause.status === 409) setError(t(moving ? "notes.moveConflict" : "notes.folderExists"));
      else if (cause instanceof ApiError && cause.status === 413) setError(t("notes.tooLarge"));
      else setError(t("notes.changeError"));
      input.current?.focus();
    }
  }

  return createPortal(
    <div className="ui-scrim fixed inset-0 z-[70] flex items-center justify-center p-4"
      onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div ref={modal} role="dialog" tabIndex={-1} aria-modal="true" aria-labelledby={headingId} aria-busy={actions.changing}
        className="ui-modal max-h-[85dvh] w-full max-w-[400px] overflow-y-auto p-5">
        <h2 id={headingId} className="mb-4 flex items-baseline gap-2 text-[17px] font-semibold tracking-[-0.01em] text-ink">
          {t(moving ? "notes.moveNote" : folder ? "notes.renameFolder" : "notes.renameNote")}
          {moving && <span dir="auto" className="min-w-0 truncate text-[13px] font-normal text-ink-secondary">{dialog.entry.name || t("notes.untitled")}</span>}
        </h2>
        <form onSubmit={(event) => void submit(event)}>
          {moving ? (
            <fieldset disabled={actions.changing} className="min-w-0">
              <NoteDestination folder={destination} onReady={setReady} onOpen={(path) => { setDestination(path); setError(""); }} />
            </fieldset>
          ) : (
            <input ref={input} className="notes-folder-name w-full" dir="auto" aria-label={t(folder ? "notes.folderName" : "notes.noteName")}
              aria-invalid={Boolean(error)} readOnly={actions.changing} value={name} maxLength={folder ? 96 : MAX_NOTE_TITLE_LENGTH}
              onChange={(event) => { setName(event.target.value); setError(""); }} />
          )}
          {error && <p role="alert" className="mt-2 text-[13px] text-danger">{error}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="ui-button" disabled={actions.changing} onClick={close}>{t("common.cancel")}</button>
            <button type="submit" className="ui-button ui-button-primary" disabled={disabled}>{t(moving ? "notes.moveHere" : "common.save")}</button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
