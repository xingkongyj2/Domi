import { ArrowLeft, FolderPlus, NotebookPen, Plus } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { ToolPage } from "@/components/ToolPageShell";
import { t } from "@/lib/i18n";
import { MAX_NOTE_FOLDER_DEPTH, type NoteFolderPath } from "../../../shared/notes";
import { NewNoteFolder } from "./NewNoteFolder";
import { NoteEditor } from "./NoteEditor";
import { NoteList } from "./NoteList";
import type { NoteDraft } from "./note-draft";
import { NotesBreadcrumb } from "./NotesBreadcrumb";
import { useNotes } from "./use-notes";
import "./notes.css";

function Retry({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-secondary">
      <span>{label}</span>
      <button type="button" className="ui-button" onClick={onRetry}>{t("notes.retry")}</button>
    </div>
  );
}

function NoteSaveError({ draft, creating, onCopy }: { draft: NoteDraft; creating: boolean; onCopy: () => void }) {
  const status = useSyncExternalStore(draft.subscribe, draft.getStatus, draft.getStatus);
  if (status === "error") return <Retry label={t("notes.saveError")} onRetry={draft.flush} />;
  if (status === "too-large") return <p role="alert" className="text-sm text-danger">{t("notes.tooLarge")}</p>;
  if (status === "conflict") return (
    <div role="alert" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-secondary">
      <span>{t("notes.conflict")}</span>
      <button type="button" className="ui-button" disabled={creating} onClick={onCopy}>{t("notes.saveCopy")}</button>
    </div>
  );
  return null;
}

export function NotesPage({ visible }: { visible: boolean }) {
  const { listing, folder, openFolder, createFolder, listStatus, selection, creating, createFailed, select, create, clearSelection, retryList, actions } = useNotes(visible);
  const { notes: items, folders } = listing;
  const [folderForm, setFolderForm] = useState(false);
  const folderFormId = useId();
  const folderButton = useRef<HTMLButtonElement>(null);
  const newNote = useRef<HTMLButtonElement>(null);
  if (!visible) return null;
  const title = t("notes.title");
  const draft = selection?.draft;
  const noteTitle = selection ? items.find((note) => note.id === selection.id)?.title || t("notes.untitled") : undefined;
  const open = (next: NoteFolderPath) => {
    setFolderForm(false);
    openFolder(next);
  };
  return (
    <ToolPage label={title}>
      <div className="notes-page" data-note-open={selection ? "" : undefined} inert={actions.changing}>
        <div className="notes-list">
          <div className="notes-list-header">
            <button type="button" ref={newNote} className="ui-button notes-create" onClick={() => void create()} disabled={creating || actions.reordering || listStatus === "loading"}>
              <Plus size={16} aria-hidden="true" />
              {t("notes.new")}
            </button>
            <button type="button" ref={folderButton} className="ui-icon-button" aria-expanded={folderForm}
              aria-controls={folderForm ? folderFormId : undefined}
              aria-label={t("notes.newFolder")} title={t("notes.newFolder")}
              disabled={actions.reordering || folder.length >= MAX_NOTE_FOLDER_DEPTH} onClick={() => setFolderForm((shown) => !shown)}>
              <FolderPlus size={16} aria-hidden="true" />
            </button>
          </div>
          {folder.length > 0 && <div className="notes-list-path"><NotesBreadcrumb folder={folder} onOpen={open} /></div>}
          {folderForm && <NewNoteFolder id={folderFormId} key={JSON.stringify(folder)} onCreate={createFolder} onClose={() => {
            setFolderForm(false);
            folderButton.current?.focus();
          }} />}
          <div className="min-h-0 overflow-y-auto px-2 pb-3">
            {createFailed && <p role="alert" className="px-2 pb-3 text-sm text-danger">{t("notes.createError")}</p>}
            {listStatus === "loading" && <p role="status" className="px-2 py-2 text-sm text-ink-secondary">{t("notes.loading")}</p>}
            {listStatus === "error" && <div className="px-2"><Retry label={t("notes.listError")} onRetry={retryList} /></div>}
            {listStatus === "ready" && items.length === 0 && folders.length === 0 && <p className="px-2 py-2 text-sm text-ink-secondary">{t(folder.length ? "notes.emptyFolder" : "notes.empty")}</p>}
            <NoteList listing={listing} folder={folder} selectedId={selection?.id}
              disabled={creating || actions.reordering || folderForm || Boolean(selection && !draft && !selection.failed)}
              onSelect={select} onOpen={open} actions={actions} />
          </div>
        </div>
        <div className="notes-document">
          {(selection || folder.length > 0) && (
            <div className="notes-document-header">
              {selection && <button type="button" className="ui-icon-button notes-list-back" aria-label={t("notes.list")} title={t("notes.list")}
                onClick={() => { clearSelection(); requestAnimationFrame(() => newNote.current?.focus({ preventScroll: true })); }}>
                <ArrowLeft size={16} aria-hidden="true" />
              </button>}
              <NotesBreadcrumb folder={folder} title={noteTitle} onOpen={open} />
            </div>
          )}
          {draft ? (
            <div className="notes-document-scroll">
              <div className="notes-document-feedback">
                <NoteSaveError draft={draft} creating={creating} onCopy={() => void create(draft)} />
                {createFailed && <p role="alert" className="text-sm text-danger md:hidden">{t("notes.createError")}</p>}
              </div>
              <NoteEditor key={selection.editorKey ?? draft.id} draft={draft} />
            </div>
          ) : selection ? (
            <div className="notes-empty-state">
              {selection.failed
                ? <Retry label={t("notes.readError")} onRetry={() => select(selection.id)} />
                : <p role="status">{t("notes.loading")}</p>}
            </div>
          ) : (
            <div className="notes-empty-state">
              <NotebookPen size={28} aria-hidden="true" />
              <p>{t(items.length || folders.length ? "notes.selectNote" : "notes.startWriting")}</p>
            </div>
          )}
        </div>
      </div>
    </ToolPage>
  );
}
