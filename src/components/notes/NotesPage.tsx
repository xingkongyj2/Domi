import { Ellipsis, FolderPlus, LayoutGrid, List, PanelLeft, Plus, Upload } from "lucide-react";
import { NavigationIcon } from "../NavigationIcon";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { TOOL_PAGE_TITLE, ToolPage } from "@/components/ToolPageShell";
import { useCaptionChrome } from "@/components/DesktopCapabilities";
import { t } from "@/lib/i18n";
import { MAX_NOTE_BYTES, MAX_NOTE_FOLDER_DEPTH, type NoteFolderPath } from "../../../shared/notes";
import { NewNoteFolder } from "./NewNoteFolder";
import { NotesMascot } from "./NotesMascot";
import { NoteWorkspace } from "./NoteWorkspace";
import { NoteNavigation } from "./NoteLinks";
import { NoteSearch } from "./NoteSearch";
import { NoteActionDialog, type NoteDialog } from "./NoteActionDialog";
import { importMarkdown } from "./note-media";
import { SidebarPopoverMenu } from "../SidebarPopoverMenu";
import { NoteList } from "./NoteList";
import { NoteTree } from "./NoteTree";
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
  const { dragProps } = useCaptionChrome();
  const notes = useNotes(visible);
  const { listing, folder, openFolder, createFolder, listStatus, selection, creating, createFailed, select, create, clearSelection, retryList, actions } = notes;
  const { notes: items, folders } = listing;
  const [scrollPositions] = useState(() => new Map<string, number>());
  const [folderForm, setFolderForm] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileList, setMobileList] = useState(false);
  const openList = useRef<HTMLButtonElement>(null);
  const closeList = useRef<HTMLButtonElement>(null);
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
  const atRoot = folder.length === 0;
  const empty = !items.length && !folders.length;
  const hasEntries = !selection && !empty && listStatus === "ready";
  const canPick = atRoot && hasEntries;
  const showFolder = !atRoot && hasEntries;
  useEffect(() => {
    if (!mobileList) return;
    if (!canPick || !visible) setMobileList(false);
    else closeList.current?.focus({ preventScroll: true });
  }, [mobileList, canPick, visible]);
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
  function dismissList() {
    setMobileList(false);
    requestAnimationFrame(() => openList.current?.focus({ preventScroll: true }));
  }
  const busy = creating || importing || actions.reordering || listStatus === "loading";
  const folderDisabled = busy || folder.length >= MAX_NOTE_FOLDER_DEPTH;
  const open = (next: NoteFolderPath) => {
    setFolderForm(false);
    openFolder(next);
  };
  const importFile = () => fileInput.current?.click();
  function changeView(cards: boolean) {
    setGallery(cards);
    try { localStorage.setItem("domi.notes.view", cards ? "gallery" : "list"); } catch {}
  }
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
  const list = {
    listing, folder, selectedId: selection?.id, onSelect: select, onOpen: open, actions,
    disabled: busy || folderForm || Boolean(selection && !draft && !selection.failed),
  };
  const backLabel = t(atRoot ? "notes.title" : selection ? "notes.list" : "notes.parent");
  const header = (tools?: ReactNode) => (
    <div className="notes-document-header tool-page-heading" {...dragProps}>
      {atRoot && !selection && <h1 className={TOOL_PAGE_TITLE} title={title}>{title}</h1>}
      {canPick && <button ref={openList} type="button" className="ui-icon-button notes-mobile-toggle"
        aria-label={t("notes.expand")} title={t("notes.expand")} aria-expanded={mobileList} aria-controls={listId}
        onClick={() => setMobileList(true)}>
        <PanelLeft size={16} aria-hidden="true" />
      </button>}
      {(selection || !atRoot) && <button type="button" className="ui-icon-button notes-list-back" aria-label={backLabel}
        title={backLabel} onClick={selection ? clearSelection : () => open(folder.slice(0, -1))}>
        <NavigationIcon name="back" className="rtl:rotate-180" />
      </button>}
      {collapsed && <button type="button" className="ui-icon-button notes-show-sidebar" title={t("notes.expand")}
        aria-label={t("notes.expand")} aria-controls={listId} aria-expanded={false} onClick={() => setCollapsed(false)}>
        <PanelLeft size={16} aria-hidden="true" />
      </button>}
      {(selection || !atRoot) && <NotesBreadcrumb folder={folder} title={selection ? noteTitle : undefined} onOpen={open} />}
      <div className="notes-header-actions">
        {showFolder && <div className="notes-view-switch" role="group" aria-label={t("notes.display")}>
          <button type="button" aria-pressed={gallery} aria-label={t("notes.gallery")} title={t("notes.gallery")}
            onClick={() => changeView(true)}><LayoutGrid size={15} aria-hidden="true" /></button>
          <button type="button" aria-pressed={!gallery} aria-label={t("notes.list")} title={t("notes.list")}
            onClick={() => changeView(false)}><List size={16} aria-hidden="true" /></button>
        </div>}
        <button type="button" className="ui-icon-button" disabled={busy} onClick={() => void create()} title={t("notes.new")} aria-label={t("notes.new")}>
          <Plus size={17} aria-hidden="true" />
        </button>
        <button type="button" className="ui-icon-button" aria-label={t("notes.search")} title={t("notes.search")} onClick={() => setSearch({})}>
          <NavigationIcon name="search" />
        </button>
        {tools ?? <SidebarPopoverMenu ariaLabel={t("notes.options")} triggerTitle={t("notes.options")} placement="below" align="end"
          triggerClassName="ui-icon-button" renderTrigger={() => <Ellipsis size={16} aria-hidden="true" />}
          items={[
            { key: "folder", label: t("notes.newFolder"), icon: <FolderPlus size={16} aria-hidden="true" />, disabled: folderDisabled, onSelect: () => setFolderForm(true) },
            { key: "import", label: t("notes.import"), icon: <Upload size={16} aria-hidden="true" />, disabled: busy, onSelect: importFile },
          ]} />}
      </div>
    </div>
  );

  return <ToolPage label={title}>
    <div className="notes-page tool-page-column" data-collapsed={collapsed || undefined} data-note-open={selection ? "" : undefined}
      data-mobile-list={mobileList && canPick ? "" : undefined}
      inert={actions.changing || importing || folderForm}>
      <div id={listId} className="notes-list" onKeyDown={(event) => {
        if (mobileList && event.key === "Escape" && !event.defaultPrevented) dismissList();
      }}>
        <div className="notes-list-header tool-page-heading" {...dragProps}>
          <button ref={closeList} type="button" className="ui-icon-button notes-mobile-toggle"
            aria-label={t("notes.collapse")} onClick={dismissList}>
            <NavigationIcon name="back" className="rtl:rotate-180" />
          </button>
          <h1 className={TOOL_PAGE_TITLE} title={title}>{title}</h1>
          <button type="button" className="ui-icon-button" aria-haspopup="dialog" aria-label={t("notes.newFolder")}
            title={t("notes.newFolder")} disabled={folderDisabled} onClick={() => setFolderForm(true)}>
            <FolderPlus size={16} aria-hidden="true" />
          </button>
          <button type="button" className="ui-icon-button notes-hide-sidebar" aria-label={t("notes.collapse")} aria-expanded={true} aria-controls={listId}
            title={t("notes.collapse")} onClick={() => setCollapsed(true)}><PanelLeft size={16} aria-hidden="true" /></button>
        </div>
        <div className="min-h-0 overflow-y-auto pb-3 pe-3">
          <NoteTree notes={notes} disabled={list.disabled} onOpen={open} />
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
        {createFailed && <p role="alert" className="notes-alert">{t("notes.createError")}</p>}
        {fileError && <Retry label={fileError} onRetry={importFile} />}
        {listStatus === "error" && <Retry label={t("notes.listError")} onRetry={retryList} />}
        {draft ? (
          <NoteNavigation value={(name) => setSearch({ initial: name, resolveTitle: true })}>
            <NoteWorkspace key={selection.editorKey ?? draft.id} draft={draft} title={noteTitle} header={header} scrollPositions={scrollPositions}
              feedback={<NoteSaveError draft={draft} creating={creating} onCopy={() => void create(draft.text, draft)} />}
              duplicate={() => void create(draft.text)} importFile={importFile}
              move={() => setDialog({ type: "move", entry: { kind: "note", id: draft.id, name: noteTitle } })} />
          </NoteNavigation>
        ) : <>
          {header()}
          {selection || listStatus === "loading" ? (
            <div className="notes-empty-state">
              {selection?.failed ? <Retry label={t("notes.readError")} onRetry={() => select(selection.id)} />
                : <p role="status">{t("notes.loading")}</p>}
            </div>
          ) : showFolder ? <div className="notes-browser" key={JSON.stringify(folder)}>
            <NoteList {...list} view={gallery ? "gallery" : "list"} />
          </div> : listStatus === "ready" && (
            <div className="notes-empty-state notes-idle" role="status">
              <NotesMascot />
              <p>{t(!atRoot ? "notes.emptyFolder" : empty ? "notes.empty" : "notes.noFileOpen")}</p>
            </div>
          )}
        </>}
      </div>
    </div>
    {folderForm && <NewNoteFolder folder={folder} onCreate={createFolder} onClose={() => setFolderForm(false)} />}
    {search && <NoteSearch {...search} close={() => setSearch(undefined)} select={select} />}
    {dialog && <NoteActionDialog dialog={dialog} source={folder} actions={actions} onClose={() => setDialog(null)} />}
  </ToolPage>;
}
