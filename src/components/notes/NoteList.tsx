import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Folder, FolderInput, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Fragment, useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MENU_ITEM, MENU_SHEET } from "@/components/menu-recipe";
import { NavigationIcon } from "@/components/NavigationIcon";
import { useHeldMenuMotion } from "@/components/MenuMotion";
import { modelMenuKey, modelMenuPointerMove } from "@/components/model-menu-keys";
import { UndoToast, useUndoToast } from "@/components/UndoToast";
import { usePopoverDismiss } from "@/hooks/use-popover-dismiss";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import type { Typeahead } from "@/lib/menu-keys";
import { stepKey } from "@/lib/sidebar-bot-drop";
import { ApiError } from "@/state/api";
import type { NoteFolderPath, NoteListing } from "../../../shared/notes";
import { NoteCard } from "./NoteGallery";
import { NoteMetadata } from "./NoteMetadata";
import { NoteActionDialog, type NoteDialog } from "./NoteActionDialog";
import { notePopoverPosition } from "./note-popover";
import type { NoteEntry } from "./notes-api";
import { itemKey, useNoteOrder } from "./use-note-order";
import { UnsavedNoteError, type useNotes } from "./use-notes";

type Menu = { entry: NoteEntry; trigger: HTMLButtonElement; anchor: DOMRect };

function itemName(entry: NoteEntry) {
  return entry.name || t("notes.untitled");
}

function NoteMenu({ id, menu, order, onClose, onDialog, onDelete }: {
  id: string;
  menu: Menu | null;
  order: ReturnType<typeof useNoteOrder>;
  onClose: () => void;
  onDialog: (dialog: NoteDialog) => void;
  onDelete: (entry: NoteEntry) => void;
}) {
  const motion = useHeldMenuMotion(menu);
  const shown = motion.value;
  const sheet = useRef<HTMLDivElement>(null);
  const typed = useRef<Typeahead | null>(null);
  const close = () => {
    menu?.trigger.focus({ preventScroll: true });
    onClose();
  };
  const boundary = useMemo(() => ({
    current: {
      contains: (target: unknown) => target instanceof Node && Boolean(
        sheet.current?.contains(target) || (menu?.trigger.hasAttribute("aria-haspopup") && menu.trigger.contains(target)),
      ),
    },
  }), [menu]);
  usePopoverDismiss(Boolean(menu), boundary, close);
  useLayoutEffect(() => {
    if (!menu) return;
    typed.current = null;
    sheet.current?.querySelector("button")?.focus({ preventScroll: true });
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && sheet.current?.contains(event.target)) return;
      onClose();
    };
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [menu, onClose]);

  if (!motion.shown || !shown) return null;
  const { entry, anchor } = shown;
  const key = itemKey(entry);
  const index = order.keys.indexOf(key);
  const position = notePopoverPosition(anchor, 184, entry.kind === "note" ? 232 : 190);
  return createPortal(
    <div className={cn("fixed z-[60]", motion.closing && "pointer-events-none")} style={position}>
      <div id={id} ref={sheet} role="menu" aria-label={t("notes.actions", { name: itemName(entry) })}
        className={cn(MENU_SHEET, "max-h-[inherit] overflow-y-auto", motion.className)} {...motion.exitProps}
        onPointerMove={modelMenuPointerMove}
        onKeyDown={(event) => modelMenuKey(event, { typed, query: "", close })}>
        {entry.kind === "note" && (
          <button type="button" role="menuitem" data-menu-row="" className={cn(MENU_ITEM, "text-ink hover:bg-menu-hover touch:min-h-10")}
            onClick={() => { close(); onDialog({ type: "move", entry }); }}>
            <FolderInput size={16} aria-hidden="true" />{t("notes.move")}
          </button>
        )}
        <button type="button" role="menuitem" data-menu-row="" className={cn(MENU_ITEM, "text-ink hover:bg-menu-hover touch:min-h-10")}
          onClick={() => { close(); onDialog({ type: "rename", entry }); }}>
          <Pencil size={16} aria-hidden="true" />{t("rename.aria")}
        </button>
        {([-1, 1] as const).map((direction) => {
          const Icon = direction === -1 ? ArrowUp : ArrowDown;
          return (
            <button type="button" role="menuitem" data-menu-row="" key={direction}
              disabled={!order.enabled || index < 0 || !order.keys[index + direction]}
              className={cn(MENU_ITEM, "text-ink enabled:hover:bg-menu-hover disabled:opacity-40 touch:min-h-10")}
              onClick={() => { close(); order.step(key, direction, shown.trigger); }}>
              <Icon size={16} aria-hidden="true" />{t(direction === -1 ? "notes.moveUp" : "notes.moveDown")}
            </button>
          );
        })}
        <button type="button" role="menuitem" data-menu-row="" className={cn(MENU_ITEM, "text-danger hover:bg-menu-hover touch:min-h-10")}
          onClick={() => { close(); onDelete(entry); }}>
          <Trash2 size={16} aria-hidden="true" />{t("common.delete")}
        </button>
      </div>
    </div>,
    document.body,
  );
}

export function NoteList({ view = "sidebar", listing, folder, selectedId, disabled, onSelect, onOpen, actions, branch }: {
  view?: "sidebar" | "gallery" | "list";
  listing: NoteListing;
  folder: NoteFolderPath;
  selectedId?: string;
  disabled: boolean;
  onSelect: (id: string) => void;
  onOpen: (folder: NoteFolderPath) => void;
  actions: ReturnType<typeof useNotes>["actions"];
  branch?: {
    selected?: string;
    expanded: (name: string) => boolean;
    toggle: (name: string) => void;
    children: (name: string) => ReactNode;
  };
}) {
  const gallery = view === "gallery";
  const detailed = view === "list";
  const [menu, setMenu] = useState<Menu | null>(null);
  const [dialog, setDialog] = useState<NoteDialog | null>(null);
  const [toast, setToast] = useUndoToast();
  const [problem, setProblem] = useState<{ text: string; retry?: () => void }>();
  const menuId = useId();
  const closeMenu = useCallback(() => setMenu(null), []);
  const order = useNoteOrder(listing, folder, disabled, async (keys) => {
    setProblem(undefined);
    try {
      return await actions.reorder(keys, folder, listing.order);
    } catch (error) {
      setProblem({ text: t(error instanceof ApiError && error.status === 409 ? "notes.orderConflict" : "notes.orderError") });
      return false;
    }
  });

  async function remove(entry: NoteEntry) {
    setProblem(undefined);
    try {
      const restore = await actions.remove(entry, folder);
      const undo = () => {
        setProblem(undefined);
        void restore().catch(() => setProblem({ text: t("notes.restoreError"), retry: undo }));
      };
      setToast({ text: t(entry.kind === "folder" ? "notes.folderDeleted" : "notes.noteDeleted"), undo });
    } catch (error) {
      setProblem({ text: t(error instanceof UnsavedNoteError ? "notes.unsaved" : "notes.changeError") });
    }
  }

  const notes = useMemo(() => new Map(listing.notes.map((note) => [note.id, note])), [listing]);
  const covers = useMemo(() => new Map(listing.covers?.map((cover) => [cover.name, cover])), [listing]);

  function row(entry: NoteEntry, index: number) {
    const directory = entry.kind === "folder";
    const cover = directory ? covers.get(entry.name) : undefined;
    const note = directory ? undefined : notes.get(entry.id);
    const detailsId = detailed && (note || cover) ? `${menuId}-details-${index}` : undefined;
    const active = directory ? branch?.selected === entry.name : selectedId === entry.id;
    const unfolded = directory && branch?.expanded(entry.name);
    const name = itemName(entry);
    const label = t("notes.actions", { name });
    const key = itemKey(entry);
    const expanded = menu !== null && itemKey(menu.entry) === key;
    const show = (trigger: HTMLButtonElement, anchor = trigger.getBoundingClientRect()) => {
      if (!disabled) setMenu({ entry, trigger, anchor });
    };
    return (
      <li key={key} className="notes-list-item" data-active={active || expanded ? "" : undefined}
        {...order.rowDrag(key)}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const trigger = event.currentTarget.querySelector<HTMLButtonElement>(".notes-list-row");
          if (trigger) show(trigger, new DOMRect(event.clientX, event.clientY));
        }}>
        {directory && branch && <button type="button" className="notes-folder-toggle"
          aria-expanded={unfolded} aria-label={t(unfolded ? "notes.foldFolder" : "notes.unfoldFolder", { name })}
          onClick={() => branch.toggle(entry.name)}>
          {unfolded ? <ChevronDown size={12} aria-hidden="true" /> : <ChevronRight size={12} className="rtl:rotate-180" aria-hidden="true" />}
        </button>}
        <button type="button" className="notes-list-row" title={name} aria-label={name} aria-current={active ? "true" : undefined}
          aria-describedby={detailsId}
          draggable={order.enabled} aria-keyshortcuts={order.enabled ? "Alt+ArrowUp Alt+ArrowDown" : undefined}
          onClick={() => directory ? onOpen([...folder, entry.name]) : onSelect(entry.id)}
          onKeyDown={(event) => {
            if (directory && branch && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
              event.preventDefault();
              const open = (event.key === "ArrowRight") !== (getComputedStyle(event.currentTarget).direction === "rtl");
              if (open !== unfolded) branch.toggle(entry.name);
              return;
            }
            const direction = stepKey(event);
            if (direction && order.enabled) {
              event.preventDefault();
              order.step(key, direction, event.currentTarget);
              return;
            }
            if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
            event.preventDefault();
            show(event.currentTarget);
          }}>
          {gallery ? <NoteCard entry={entry} note={cover?.first ?? note} cover={cover} /> : (
            <>
              <span className="notes-row-icon">
                {directory ? <Folder size={16} aria-hidden="true" /> : <NavigationIcon name="note" />}
              </span>
              <span dir="auto" className="min-w-0 flex-1 truncate">{name}</span>
              {detailsId && <NoteMetadata key={note?.updatedAt} id={detailsId} note={note} cover={cover} folder={folder} />}
            </>
          )}
        </button>
        <button type="button" className="ui-icon-button notes-list-more" aria-label={label} title={label}
          aria-haspopup="menu" aria-expanded={expanded} aria-controls={expanded ? menuId : undefined} disabled={disabled}
          onClick={(event) => expanded ? closeMenu() : show(event.currentTarget)}>
          <MoreHorizontal size={16} aria-hidden="true" />
        </button>
      </li>
    );
  }

  return (
    <>
      {problem && (
        <div role="alert" className="flex flex-wrap items-center gap-2 px-2 py-1 text-[13px] text-danger">
          {problem.text}
          {problem.retry && <button type="button" className="ui-button" onClick={problem.retry}>{t("notes.retry")}</button>}
          <button type="button" className="ui-button" onClick={() => setProblem(undefined)}>{t("common.close")}</button>
        </div>
      )}
      {order.keys.length > 0 && (
        <ul className={gallery ? "notes-gallery" : "notes-rows"} aria-label={t(gallery ? "notes.gallery" : "notes.list")}>
          {order.keys.map((key, index) => {
            const entry = order.entries.get(key);
            if (!entry) return null;
            if (!branch || entry.kind !== "folder") return row(entry, index);
            return <Fragment key={key}>
              {row(entry, index)}
              {branch.expanded(entry.name) && <li role="presentation" className="notes-tree-children"
                style={{ paddingInlineStart: folder.length < 4 ? "0.875rem" : "0.25rem" }}>{branch.children(entry.name)}</li>}
            </Fragment>;
          })}
        </ul>
      )}
      <span role="status" className="sr-only">{order.status}</span>
      <NoteMenu id={menuId} menu={menu} order={order} onClose={closeMenu} onDialog={setDialog} onDelete={(entry) => void remove(entry)} />
      {dialog && <NoteActionDialog dialog={dialog} source={folder} actions={actions} onClose={() => setDialog(null)} />}
      <UndoToast toast={toast} onDone={() => setToast(null)} />
    </>
  );
}
