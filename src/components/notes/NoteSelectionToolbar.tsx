import { activeEditor$, addComposerChild$, lexical, realmPlugin, useCellValue } from "@mdxeditor/editor";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "@/lib/i18n";
import { ChevronDown, Type } from "lucide-react";
import { BASIC_FORMATS, INSERT_FORMATS, INLINE_FORMATS, SELECTION_FORMATS, type NoteFormat, useNoteFormat } from "./note-formats";
import { notePopoverPosition, noteSelectionRect, watchNoteViewport } from "./note-popover";

function NoteSelectionToolbar() {
  const [blocks, setBlocks] = useState(false);
  const editor = useCellValue(activeEditor$);
  const applyFormat = useNoteFormat();
  const toolbar = useRef<HTMLDivElement>(null);
  const savedSelection = useRef<lexical.RangeSelection | null>(null);
  const [view, setView] = useState<{
    position: ReturnType<typeof notePopoverPosition>;
    pressed: ReadonlySet<lexical.TextFormatType>;
  } | null>(null);

  useEffect(() => {
    if (!editor) return;
    function dismiss() {
      setBlocks(false);
      savedSelection.current = null;
      setView(null);
    }
    const update = () => {
      if (toolbar.current?.contains(document.activeElement)) return;
      const root = editor.getRootElement();
      if (!root || root !== document.activeElement || editor.isComposing() || window.getSelection()?.isCollapsed !== false) {
        dismiss();
        return;
      }
      const rect = noteSelectionRect(root);
      const selection = editor.getEditorState().read(() => {
        const selected = lexical.$getSelection();
        return lexical.$isRangeSelection(selected) && !selected.isCollapsed() ? selected.clone() : null;
      });
      if (!rect || !selection || Math.max(rect.width, rect.height) === 0) {
        dismiss();
        return;
      }
      savedSelection.current = selection;
      const pressed = new Set(INLINE_FORMATS.map(({ value }) => value).filter((value) => selection.hasFormat(value)));
      const top = root.closest(".notes-document-scroll")?.getBoundingClientRect().top;
      const width = 352;
      const anchor = new DOMRect(rect.left + (rect.width - width) / 2, rect.top, width, rect.height);
      setView({ position: notePopoverPosition(anchor, width, blocks ? 156 : 50, top), pressed });
    };
    const unregister = editor.registerUpdateListener(update);
    const unregisterBlur = editor.registerCommand(lexical.BLUR_COMMAND, (event) => {
      if (!(event.relatedTarget instanceof Node && toolbar.current?.contains(event.relatedTarget))) dismiss();
      return false;
    }, lexical.COMMAND_PRIORITY_LOW);
    const unregisterKey = editor.registerCommand(lexical.KEY_DOWN_COMMAND, (event) => {
      if (event.key !== "F10" || !event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return false;
      const first = toolbar.current?.querySelector("button");
      if (!first) return false;
      event.preventDefault();
      first.focus();
      return true;
    }, lexical.COMMAND_PRIORITY_HIGH);
    const unwatch = watchNoteViewport(update);
    document.addEventListener("selectionchange", update);
    update();
    return () => {
      unregister(); unregisterBlur(); unregisterKey(); unwatch();
      document.removeEventListener("selectionchange", update);
    };
  }, [blocks, editor]);

  function apply(format: NoteFormat) {
    const selection = savedSelection.current;
    if (!editor || !selection) return;
    editor.getRootElement()?.focus({ preventScroll: true });
    editor.update(() => { lexical.$setSelection(selection.clone()); }, {
      onUpdate: () => applyFormat(editor, format),
    });
    setBlocks(false);
    if (format.type === "link") setView(null);
  }

  if (!view) return null;
  return createPortal(
    <div ref={toolbar} role="toolbar" aria-label={t("notes.format.selection")} aria-keyshortcuts="Alt+F10"
      className="notes-format-popover notes-selection-toolbar" style={view.position}
      onBlur={(event) => {
        if (event.relatedTarget instanceof Node && (toolbar.current?.contains(event.relatedTarget)
          || editor?.getRootElement()?.contains(event.relatedTarget))) return;
        setView(null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          editor?.getRootElement()?.focus({ preventScroll: true });
          setView(null);
        }
      }}>
      <button type="button" className="notes-format-grid-option" aria-label={t("notes.format.block")} title={t("notes.format.block")}
        aria-pressed={blocks} onPointerDown={(event) => event.preventDefault()} onClick={() => setBlocks(!blocks)}>
        <span className="flex"><Type size={16} aria-hidden="true" /><ChevronDown size={12} aria-hidden="true" /></span>
      </button>
      {SELECTION_FORMATS.map((format) => (
        <button key={format.id} type="button" className="notes-format-grid-option" aria-label={t(format.label)} title={t(format.label)}
          aria-pressed={format.type === "inline" ? view.pressed.has(format.value) : undefined}
          onPointerDown={(event) => event.preventDefault()} onClick={() => apply(format)}>
          <format.icon size={16} aria-hidden="true" />
        </button>
      ))}
      {blocks && <div className="notes-format-grid col-span-full border-t border-hairline pt-1">
        {[...BASIC_FORMATS, ...INSERT_FORMATS].filter((format) => ["align", "code-block", "list", "quote", "paragraph", "heading"].includes(format.type) ||
          format.id === "sub" || format.id === "sup").map((format) => (
          <button key={format.id} type="button" className="notes-format-grid-option" aria-label={t(format.label)} title={t(format.label)}
            onPointerDown={(event) => event.preventDefault()} onClick={() => apply(format)}><format.icon size={16} aria-hidden="true" /></button>
        ))}
      </div>}
    </div>, document.body,
  );
}

export const noteSelectionToolbarPlugin = realmPlugin({
  init: (realm) => realm.pub(addComposerChild$, NoteSelectionToolbar),
});
