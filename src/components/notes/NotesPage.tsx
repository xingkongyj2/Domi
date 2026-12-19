import { ArrowLeft, NotebookPen, Plus } from "lucide-react";
import { useSyncExternalStore } from "react";
import { ToolPage } from "@/components/ToolPageShell";
import { t } from "@/lib/i18n";
import { NoteEditor } from "./NoteEditor";
import type { NoteDraft } from "./note-draft";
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

function NoteSaveStatus({ draft, creating, onCopy }: { draft: NoteDraft; creating: boolean; onCopy: () => void }) {
  const status = useSyncExternalStore(draft.subscribe, draft.getStatus, draft.getStatus);
  if (status === "error") return <Retry label={t("notes.saveError")} onRetry={draft.flush} />;
  if (status === "too-large") return <p role="alert" className="text-sm text-danger">{t("notes.tooLarge")}</p>;
  if (status === "conflict") return (
    <div role="alert" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-secondary">
      <span>{t("notes.conflict")}</span>
      <button type="button" className="ui-button" disabled={creating} onClick={onCopy}>{t("notes.saveCopy")}</button>
    </div>
  );
  return <span role="status" className="text-xs text-ink-secondary">{t(status === "pending" ? "notes.saving" : "notes.saved")}</span>;
}

export function NotesPage({ visible }: { visible: boolean }) {
  const { items, listStatus, selection, creating, createFailed, select, create, clearSelection, retryList } = useNotes(visible);
  if (!visible) return null;
  const title = t("notes.title");
  const draft = selection?.draft;
  return (
    <ToolPage label={title}>
      <div className="notes-page" data-note-open={selection ? "" : undefined}>
        <div className="notes-list">
          <div className="notes-list-header">
            <h1 className="text-sm font-semibold text-ink md:sr-only">{title}</h1>
            <button type="button" className="ui-button notes-create" onClick={() => void create()} disabled={creating || listStatus === "loading"}>
              <Plus size={16} aria-hidden="true" />
              {t("notes.new")}
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto px-2 pb-3">
            {createFailed && !selection && <p role="alert" className="px-2 pb-3 text-sm text-danger">{t("notes.createError")}</p>}
            {listStatus === "loading" && <p role="status" className="px-2 py-2 text-sm text-ink-secondary">{t("notes.loading")}</p>}
            {listStatus === "error" && <div className="px-2"><Retry label={t("notes.listError")} onRetry={retryList} /></div>}
            {listStatus === "ready" && items.length === 0 && <p className="px-2 py-2 text-sm text-ink-secondary">{t("notes.empty")}</p>}
            {items.length > 0 && (
              <ul className="space-y-0.5" aria-label={t("notes.list")}>
                {items.map(({ id, title: noteTitle }) => (
                  <li key={id}>
                    <button type="button" aria-current={selection?.id === id ? "true" : undefined} className="notes-list-row"
                      onClick={() => select(id)} dir="auto">
                      <span className="truncate">{noteTitle || t("notes.untitled")}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="notes-document">
          {selection && (
            <div className="notes-document-header">
              <button type="button" className="ui-button notes-list-back" onClick={clearSelection}>
                <ArrowLeft size={16} aria-hidden="true" />{t("notes.list")}
              </button>
              {draft && <NoteSaveStatus draft={draft} creating={creating} onCopy={() => void create(draft)} />}
              {createFailed && <p role="alert" className="text-sm text-danger">{t("notes.createError")}</p>}
            </div>
          )}
          {draft ? (
            <div className="notes-document-scroll">
              <NoteEditor key={draft.id} draft={draft} />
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
              <p>{t(items.length ? "notes.selectNote" : "notes.startWriting")}</p>
            </div>
          )}
        </div>
      </div>
    </ToolPage>
  );
}
