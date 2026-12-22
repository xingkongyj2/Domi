import { lexical } from "@mdxeditor/editor";
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SidebarPopoverMenu } from "../SidebarPopoverMenu";
import { t } from "@/lib/i18n";

type Block = { key: string; element: HTMLElement; top: number; start: number; first: boolean; last: boolean };

export function NoteBlockTools({ editor }: { editor: lexical.LexicalEditor }) {
  const [block, setBlock] = useState<Block>();
  const [opened, setOpened] = useState(false);
  const tools = useRef<HTMLDivElement>(null);

  useEffect(() => editor.registerRootListener((root) => {
    const scroll = root?.closest<HTMLElement>(".notes-document-scroll");
    if (!root || !scroll || opened) return;
    const hide = () => setBlock(undefined);
    const move = (event: PointerEvent) => {
      if (event.buttons || event.pointerType === "touch" || tools.current?.contains(event.target as Node)) return;
      const rect = root.getBoundingClientRect();
      const start = getComputedStyle(root).direction === "rtl" ? rect.right + 4 : rect.left - 56;
      const target = document.elementFromPoint(Math.max(rect.left + 4, Math.min(rect.right - 4, event.clientX)), event.clientY);
      const element = target?.closest<HTMLElement>(".notes-prose > *");
      if (!element || element.parentElement !== root || element.matches("h1:first-child")) { hide(); return; }
      const key = editor.read(() => lexical.$getNearestNodeFromDOMNode(element)?.getKey());
      if (!key) return;
      const bounds = element.getBoundingClientRect();
      const top = bounds.top + Math.min(12, (bounds.height - 26) / 2);
      const pane = scroll.getBoundingClientRect();
      const outline = scroll.parentElement?.querySelector(".notes-outline")?.getBoundingClientRect();
      if (top < pane.top || start < pane.left || start + 48 > pane.right || (outline && top < outline.bottom && top + 24 > outline.top &&
        start < outline.right && start + 48 > outline.left)) { hide(); return; }
      setBlock((old) => old?.element === element && old.top === top && old.start === start ? old :
        { key, element, top, start, first: !element.previousElementSibling, last: !element.nextElementSibling });
    };
    const leave = (event: PointerEvent) => {
      if (!(event.relatedTarget instanceof Node && tools.current?.contains(event.relatedTarget))) hide();
    };
    scroll.addEventListener("pointermove", move);
    scroll.addEventListener("pointerleave", leave);
    scroll.addEventListener("scroll", hide);
    window.addEventListener("resize", hide);
    const stop = editor.registerUpdateListener(hide);
    return () => {
      scroll.removeEventListener("pointermove", move);
      scroll.removeEventListener("pointerleave", leave);
      scroll.removeEventListener("scroll", hide);
      window.removeEventListener("resize", hide);
      stop();
    };
  }), [editor, opened]);

  if (!block || !block.element.isConnected) return null;
  function change(action: "add" | "up" | "down" | "delete") {
    if (!block) return;
    editor.update(() => {
      const node = lexical.$getNodeByKey(block.key);
      if (!node) return;
      if (action === "add") {
        const paragraph = lexical.$createParagraphNode();
        node.insertAfter(paragraph);
        paragraph.append(lexical.$createTextNode("/"));
        paragraph.selectEnd();
      }
      if (action === "delete") {
        node.remove();
        if (lexical.$getRoot().isEmpty()) lexical.$getRoot().append(lexical.$createParagraphNode());
      }
      if (action === "up") node.getPreviousSibling()?.insertBefore(node);
      if (action === "down") node.getNextSibling()?.insertAfter(node);
    }, { tag: lexical.HISTORY_PUSH_TAG });
    setBlock(undefined);
  }
  return createPortal(<div ref={tools} className="notes-block-tools" style={{ top: block.top, left: block.start }}>
    <button type="button" title={t("notes.addBlock")} aria-label={t("notes.addBlock")}
      onPointerDown={(event) => event.preventDefault()} onClick={() => change("add")}><Plus size={14} aria-hidden="true" /></button>
    <SidebarPopoverMenu ariaLabel={t("notes.blockMenu")} triggerTitle={t("notes.blockMenu")} placement="below"
      onOpenChange={setOpened} renderTrigger={() => <GripVertical size={14} aria-hidden="true" />}
      items={[
        { key: "up", label: t("notes.moveUp"), icon: <ArrowUp size={16} aria-hidden="true" />, disabled: block.first, onSelect: () => change("up") },
        { key: "down", label: t("notes.moveDown"), icon: <ArrowDown size={16} aria-hidden="true" />, disabled: block.last, onSelect: () => change("down") },
        { key: "delete", label: t("common.delete"), icon: <Trash2 size={16} aria-hidden="true" />, onSelect: () => change("delete") },
      ]} />
  </div>, document.body);
}
