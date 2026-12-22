import { ChevronDown, Ellipsis, FolderPlus, LayoutGrid, List, PanelLeft, Plus, Upload } from "lucide-react";
import { NavigationIcon } from "../NavigationIcon";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ToolPage } from "@/components/ToolPageShell";
import { t } from "@/lib/i18n";
import { MAX_NOTE_BYTES, MAX_NOTE_FOLDER_DEPTH, type NoteFolderPath } from "../../../shared/notes";
import { NewNoteFolder } from "./NewNoteFolder";
import { NoteWorkspace } from "./NoteWorkspace";
import { NoteNavigation } from "./NoteLinks";
import { NoteSearch } from "./NoteSearch";
import { NoteActionDialog, type NoteDialog } from "./NoteActionDialog";
import { importMarkdown } from "./note-media";
import { SidebarPopoverMenu } from "../SidebarPopoverMenu";
import { NoteList } from "./NoteList";
import { NoteTabs } from "./NoteTabs";
import { NoteDivider } from "./NoteDivider";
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
  const { listing, folder, openFolder, createFolder, listStatus, selection, tabs, closeTab, creating, createFailed, select, create, clearSelection, retryList, actions } = useNotes(visible);
  const { notes: items, folders } = listing;
  const scrollPositions = useRef(new Map<string, number>());
  const [folderForm, setFolderForm] = useState(false);
  const folderFormId = useId();
  const folderButton = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [gallery, setGallery] = useState(() => {
    try { return localStorage.getItem("domi.notes.view") !== "list"; }
    catch { return true; }
  });
  const [search, setSearch] = useState<{ initial?: string; resolveTitle?: boolean }>();
  const [dialog, setDialog] = useState<NoteDialog | null>(null);
  const [fileError, setFileError] = useState("");
  const [importing, setImporting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const listId = useId();
  useEffect(() => {
    if (!visible) return;
    const key = (event: KeyboardEvent) => {
      if (event.isComposing || event.defaultPrevented || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey ||
        event.key.toLowerCase() !== "j" || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      event.preventDefault();
      setSearch({});
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [visible]);
  if (!visible) return null;
  const title = t("notes.title");
  const draft = selection?.draft;
  const noteTitle = items.find((note) => note.id === selection?.id)?.title || t("notes.untitled");
  const empty = !items.length && !folders.length;
  const busy = creating || importing || actions.reordering || listStatus === "loading";
  const folderDisabled = busy || folder.length >= MAX_NOTE_FOLDER_DEPTH;
  const open = (next: NoteFolderPath) => {
    setFolderForm(false);
    openFolder(next);
  };
  const importFile = () => fileInput.current?.click();
  async function load(file: File) {
    setFileError("");
    setImporting(true);
    try {
      const text = await importMarkdown(file);
      if (new Blob([text]).size > MAX_NOTE_BYTES) setFileError(t("notes.tooLarge"));
      else await create(text);
    } catch { setFileError(t("notes.importError")); }
    finally { setImporting(false); }
  }
  function showFolderForm() {
    setCollapsed(false);
    setFolderForm(true);
    if (window.matchMedia("(max-width: 767px)").matches) clearSelection();
  }
  const list = {
    listing, folder, selectedId: selection?.id, onSelect: select, onOpen: open, actions,
    disabled: busy || folderForm || Boolean(selection && !draft && !selection.failed),
  };
  const folderFormView = folderForm && <NewNoteFolder id={folderFormId} key={JSON.stringify(folder)} onCreate={createFolder}
    onClose={() => { setFolderForm(false); folderButton.current?.focus(); }} />;
  const header = (tools?: ReactNode) => (<>
    <div className="notes-document-header">
      {selection && <button type="button" className="ui-icon-button notes-list-back" aria-label={t("notes.list")}
        title={t("notes.list")} onClick={clearSelection}><NavigationIcon name="back" className="rtl:rotate-180" /></button>}
      {collapsed && <button type="button" className="ui-icon-button notes-show-sidebar" title={t("notes.expand")}
        aria-label={t("notes.expand")} aria-controls={listId} aria-expanded={false} onClick={() => setCollapsed(false)}>
        <PanelLeft size={16} aria-hidden="true" />
      </button>}
      <NotesBreadcrumb folder={folder} title={selection ? noteTitle : undefined} onOpen={open} />
      <div className="notes-header-actions">
        <button type="button" className="ui-icon-button" disabled={busy} onClick={() => void create()} title={t("notes.new")} aria-label={t("notes.new")}>
          <Plus size={17} aria-hidden="true" />
        </button>
        {!selection && <button type="button" className="ui-icon-button" aria-label={t(gallery ? "notes.list" : "notes.gallery")}
          title={t(gallery ? "notes.list" : "notes.gallery")} onClick={() => {
            setGallery(!gallery);
            try { localStorage.setItem("domi.notes.view", gallery ? "list" : "gallery"); } catch {}
          }}>
          {gallery ? <List size={16} aria-hidden="true" /> : <LayoutGrid size={16} aria-hidden="true" />}
        </button>}
        <button type="button" className="ui-icon-button" aria-label={t("notes.search")} title={t("notes.search")} onClick={() => setSearch({})}>
          <NavigationIcon name="search" />
        </button>
        {tools ?? <SidebarPopoverMenu ariaLabel={t("notes.options")} triggerTitle={t("notes.options")} placement="below" align="end"
          triggerClassName="ui-icon-button" renderTrigger={() => <Ellipsis size={16} aria-hidden="true" />}
          items={[
            { key: "folder", label: t("notes.newFolder"), icon: <FolderPlus size={16} aria-hidden="true" />, disabled: folderDisabled, onSelect: showFolderForm },
            { key: "import", label: t("notes.import"), icon: <Upload size={16} aria-hidden="true" />, disabled: busy, onSelect: importFile },
          ]} />}
      </div>
    </div>
    {selection && <NoteTabs active={selection.id} tabs={tabs} select={select}
      close={(id) => { scrollPositions.current.delete(id); closeTab(id); }} />}
  </>);

  return <ToolPage label={title}>
    <div className="notes-page" data-collapsed={collapsed || undefined} data-note-open={selection ? "" : undefined}
      inert={actions.changing || importing}>
      <div id={listId} className="notes-list" hidden={collapsed}>
        <div className="notes-list-header">
          <button type="button" ref={folderButton} className="ui-icon-button" aria-expanded={folderForm}
            aria-controls={folderForm ? folderFormId : undefined} aria-label={t("notes.newFolder")} title={t("notes.newFolder")}
            disabled={folderDisabled} onClick={() => setFolderForm(!folderForm)}><FolderPlus size={16} aria-hidden="true" /></button>
          <button type="button" className="ui-icon-button" aria-label={t("notes.collapse")} aria-expanded={true} aria-controls={listId}
            title={t("notes.collapse")} onClick={() => { setFolderForm(false); setCollapsed(true); }}><PanelLeft size={16} aria-hidden="true" /></button>
        </div>
        <button type="button" className="notes-library-name" onClick={() => open(folder.slice(0, -1))}
          title={folder.length ? t("notes.parent") : title}>
          <span className="truncate" dir="auto">{folder.at(-1) || title}</span>
          <ChevronDown size={12} aria-hidden="true" className={folder.length ? "rotate-90 rtl:-rotate-90" : ""} />
        </button>
        <div className="min-h-0 overflow-y-auto px-3 pb-3">
          <NoteList {...list} />
        </div>
        <NoteDivider controls={listId} />
      </div>
      <div className="notes-document">
        <input type="file" hidden accept=".md,.markdown,.mdown,.txt,text/markdown" ref={fileInput} aria-label={t("notes.import")}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void load(file);
          }} />
        {folderFormView}
        {createFailed && <p role="alert" className="notes-alert">{t("notes.createError")}</p>}
        {fileError && <Retry label={fileError} onRetry={importFile} />}
        {listStatus === "error" && <Retry label={t("notes.listError")} onRetry={retryList} />}
        {draft ? (
          <NoteNavigation value={(name) => setSearch({ initial: name, resolveTitle: true })}>
            <NoteWorkspace key={selection.editorKey ?? draft.id} draft={draft} title={noteTitle} header={header} scrollPositions={scrollPositions}
              feedback={<NoteSaveError draft={draft} creating={creating} onCopy={() => void create(draft.text, draft)} />}
              backlinks={() => setSearch({ initial: "[[" + noteTitle + "]]" })}
              duplicate={() => void create(draft.text)} importFile={importFile}
              move={() => setDialog({ type: "move", entry: { kind: "note", id: draft.id, name: noteTitle } })}
              rename={() => setDialog({ type: "rename", entry: { kind: "note", id: draft.id, name: noteTitle } })} />
          </NoteNavigation>
        ) : <>
          {header()}
          {selection || listStatus === "loading" ? (
            <div className="notes-empty-state">
              {selection?.failed ? <Retry label={t("notes.readError")} onRetry={() => select(selection.id)} />
                : <p role="status">{t("notes.loading")}</p>}
            </div>
          ) : empty ? (
            <div className="notes-empty-state">
              <p>{t(folder.length ? "notes.emptyFolder" : "notes.empty")}</p>
              <button type="button" className="ui-button ui-button-primary" disabled={busy} onClick={() => void create()}>
                <NavigationIcon name="create" />{t("notes.new")}
              </button>
            </div>
          ) : <div className="notes-browser" key={JSON.stringify(folder)}><NoteList {...list} gallery={gallery} /></div>}
        </>}
      </div>
    </div>
    {search && <NoteSearch {...search} close={() => setSearch(undefined)} select={select} />}
    {dialog && <NoteActionDialog dialog={dialog} source={folder} actions={actions} onClose={() => setDialog(null)} />}
  </ToolPage>;
}
