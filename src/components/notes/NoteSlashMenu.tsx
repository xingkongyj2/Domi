import { $isHeadingNode } from "@lexical/rich-text";
import { addComposerChild$, lexical, realmPlugin, rootEditor$, useCellValue } from "@mdxeditor/editor";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "@/lib/i18n";
import { $replaceNoteParagraph, BASIC_FORMATS, INSERT_FORMATS, type NoteFormat, useNoteFormat } from "./note-formats";
import { notePopoverPosition, noteSelectionRect, watchNoteViewport } from "./note-popover";

const GRID_COLUMNS = 6;
export const showBlockMenu = lexical.createCommand<string>();
const ALL_FORMATS = [...BASIC_FORMATS, ...INSERT_FORMATS];
const BASIC_ROWS = Array.from({ length: Math.ceil(BASIC_FORMATS.length / GRID_COLUMNS) }, (_, row) =>
  BASIC_FORMATS.slice(row * GRID_COLUMNS, (row + 1) * GRID_COLUMNS));
const MENU_ROWS = [...BASIC_ROWS, ...INSERT_FORMATS.map((format) => [format])];
type Trigger = { key: string; query: string };
const { $getSelection, $isParagraphNode, $isRangeSelection, $isTextNode } = lexical;

function $slashTrigger(): Trigger | null {
  const selection = $getSelection();
  if (!$isRangeSelection(selection) || !selection.isCollapsed()) return null;
  const node = selection.anchor.getNode();
  const block = node.getParent();
  const title = $isHeadingNode(block) && block.getTag() === "h1" && !block.getPreviousSibling();
  if (!$isTextNode(node) || (!$isParagraphNode(block) && !title) || block.getChildrenSize() !== 1 || !lexical.$isRootNode(block.getParent())) return null;
  const text = node.getTextContent();
  return /^\/[^\s/]{0,28}$/.test(text) && selection.anchor.offset === text.length
    ? { key: node.getKey(), query: text.slice(1) }
    : null;
}

function stepMenu(rows: readonly (readonly NoteFormat[])[], active: NoteFormat, key: string, rtl: boolean) {
  const formats = rows.flat();
  if (key === "ArrowLeft" || key === "ArrowRight") {
    const step = (key === "ArrowRight") !== rtl ? 1 : -1;
    return formats[(formats.indexOf(active) + step + formats.length) % formats.length];
  }
  const rowIndex = rows.findIndex((row) => row.includes(active));
  const column = rows[rowIndex].indexOf(active);
  const step = key === "ArrowDown" ? 1 : -1;
  const next = rows[(rowIndex + step + rows.length) % rows.length];
  return next[Math.min(column, next.length - 1)];
}

function NoteSlashMenu() {
  const editor = useCellValue(rootEditor$);
  const applyFormat = useNoteFormat();
  const menuId = useId();
  const dismissed = useRef<string | null>(null);
  const insertAt = useRef<string | undefined>(undefined);
  const scrollMenu = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<(Trigger & { position: ReturnType<typeof notePopoverPosition> }) | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const query = menu?.query.toLocaleLowerCase() ?? "";
  const results = query ? ALL_FORMATS.filter((format) =>
    format.id.includes(query) || (format.type === "inline" && format.value.includes(query)) || t(format.label).toLocaleLowerCase().includes(query)) : ALL_FORMATS;
  const active = results.find(({ id }) => id === selected) ?? results[0];
  const activeId = menu && active ? `${menuId}-${active.id}` : undefined;

  useEffect(() => {
    if (!editor) return;
    const show = editor.registerCommand(showBlockMenu, (key) => {
      editor.getRootElement()?.focus({ preventScroll: true });
      dismissed.current = null;
      insertAt.current = key;
      setSelected(null);
      update(editor.getEditorState());
      return true;
    }, lexical.COMMAND_PRIORITY_NORMAL);
    const update = (state: lexical.EditorState) => {
      const root = editor.getRootElement();
      const key = insertAt.current;
      const target = key && editor.getElementByKey(key);
      if (target) {
        const rect = target.getBoundingClientRect();
        setMenu({ key, query: "", position: notePopoverPosition(new DOMRect(rect.left, rect.bottom, 0, 0), 304, 456) });
        return;
      }
      const trigger = root === document.activeElement && !editor.isComposing() ? state.read($slashTrigger) : null;
      if (!trigger) dismissed.current = null;
      if (!trigger || !root || dismissed.current === trigger.key) {
        setMenu(null);
        return;
      }
      const anchor = noteSelectionRect(root, editor.getElementByKey(trigger.key));
      setMenu(anchor ? { ...trigger, position: notePopoverPosition(anchor, 304, 422) } : null);
    };
    const unregister = editor.registerUpdateListener(({ editorState, prevEditorState }) => {
      const old = prevEditorState.read($slashTrigger);
      const current = editorState.read($slashTrigger);
      if (old?.query !== current?.query || old?.key !== current?.key) setSelected(null);
      update(editorState);
    });
    const unregisterBlur = editor.registerCommand(lexical.BLUR_COMMAND, () => {
      insertAt.current = undefined;
      setMenu(null);
      return false;
    }, lexical.COMMAND_PRIORITY_LOW);
    const dismiss = (event: Event) => {
      if (!insertAt.current || scrollMenu.current?.contains(event.target as Node)) return;
      insertAt.current = undefined;
      setMenu(null);
    };
    document.addEventListener("pointerdown", dismiss, true);
    const unwatch = watchNoteViewport(() => update(editor.getEditorState()));
    return () => { show(); unregister(); unregisterBlur(); unwatch(); document.removeEventListener("pointerdown", dismiss, true); };
  }, [editor]);

  function choose(format: NoteFormat) {
    if (!editor || !menu) return;
    dismissed.current = menu.key;
    setMenu(null);
    let applyAfterUpdate = false;
    editor.update(() => {
      const node = lexical.$getNodeByKey(menu.key);
      if (!node) return;
      let block: lexical.ElementNode;
      if (insertAt.current === menu.key) {
        insertAt.current = undefined;
        block = lexical.$createParagraphNode();
        node.insertAfter(block);
      } else {
        if (!$isTextNode(node) || $slashTrigger()?.key !== menu.key) return;
        block = node.getParentOrThrow();
        node.remove();
      }
      if ($replaceNoteParagraph(block, format)) return;
      const paragraph = $isParagraphNode(block) ? block : block.replace(lexical.$createParagraphNode());
      const selection = paragraph.selectStart();
      if (format.type === "inline") selection.toggleFormat(format.value);
      else applyAfterUpdate = true;
    }, { tag: lexical.HISTORY_PUSH_TAG, onUpdate: () => { if (applyAfterUpdate) applyFormat(editor, format); } });
  }

  useEffect(() => {
    if (!editor || !menu) return;
    return editor.registerCommand(lexical.KEY_DOWN_COMMAND, (event) => {
      if (event.isComposing || editor.isComposing() || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return false;
      if (event.key === "Escape") {
        dismissed.current = menu.key;
        setMenu(null);
        if (insertAt.current) insertAt.current = undefined;
        else if (!menu.query) editor.update(() => {
          const command = lexical.$getNodeByKey(menu.key);
          if ($isTextNode(command) && command.getTextContent() === "/") command.remove();
        });
      } else if (active && (event.key === "ArrowDown" || event.key === "ArrowUp" || (!query && (event.key === "ArrowLeft" || event.key === "ArrowRight")))) {
        const rows = query ? results.map((format) => [format]) : MENU_ROWS;
        const rtl = getComputedStyle(scrollMenu.current ?? document.body).direction === "rtl";
        const next = stepMenu(rows, active, event.key, rtl);
        setSelected(next.id);
        document.getElementById(`${menuId}-${next.id}`)?.scrollIntoView({ block: "nearest" });
      } else if (active && (event.key === "Home" || event.key === "End")) {
        const next = results[event.key === "Home" ? 0 : results.length - 1];
        setSelected(next.id);
        document.getElementById(menuId + "-" + next.id)?.scrollIntoView({ block: "nearest" });
      } else if (active && event.key === "Enter") {
        choose(active);
      } else {
        if (insertAt.current) {
          insertAt.current = undefined;
          setMenu(null);
        }
        return false;
      }
      event.preventDefault();
      event.stopPropagation();
      return true;
    }, lexical.COMMAND_PRIORITY_HIGH);
  });

  useEffect(() => {
    const root = editor?.getRootElement();
    if (!root || !activeId) return;
    root.setAttribute("aria-controls", menuId);
    root.setAttribute("aria-activedescendant", activeId);
    return () => {
      root.removeAttribute("aria-controls");
      root.removeAttribute("aria-activedescendant");
    };
  }, [activeId, editor, menuId]);

  useEffect(() => {
    if (scrollMenu.current) scrollMenu.current.scrollTop = 0;
  }, [query]);

  if (!menu) return null;
  const option = (format: NoteFormat, compact = false) => {
    const label = t(format.label);
    return (
      <div key={format.id} id={`${menuId}-${format.id}`} role="option" aria-selected={active === format}
        aria-label={compact ? label : undefined} title={compact ? label : undefined}
        className={compact ? "notes-format-grid-option" : "ui-menu-row notes-format-row"}
        data-note-format={format.id} onPointerMove={() => setSelected(format.id)}
        onPointerDown={(event) => event.preventDefault()} onClick={() => choose(format)}>
        <format.icon size={16} aria-hidden="true" />
        {!compact && <span>{label}</span>}
      </div>
    );
  };

  return createPortal(
    <div ref={scrollMenu} id={menuId} role="listbox" aria-label={t("notes.format.label")}
      className="notes-format-popover notes-slash-menu" style={menu.position}>
      {query ? results.length ? results.map((format) => option(format)) : (
        <p role="status" className="notes-format-group-label">{t("notes.format.empty")}</p>
      ) : (
        <>
          <div role="group" aria-labelledby={`${menuId}-basic`}>
            <div className="notes-format-group-label" id={`${menuId}-basic`}>{t("notes.format.basic")}</div>
            <div className="notes-format-grid">{BASIC_FORMATS.map((format) => option(format, true))}</div>
          </div>
          <div role="group" aria-labelledby={`${menuId}-insert`} className="notes-format-insert">
            <div className="notes-format-group-label" id={`${menuId}-insert`}>{t("notes.format.insert")}</div>
            {INSERT_FORMATS.map((format) => option(format))}
          </div>
        </>
      )}
    </div>, document.body,
  );
}

export const noteSlashMenuPlugin = realmPlugin({
  init: (realm) => realm.pub(addComposerChild$, NoteSlashMenu),
});
