import { lexical } from "@mdxeditor/editor";
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SidebarPopoverMenu } from "../SidebarPopoverMenu";
import { showBlockMenu } from "./NoteSlashMenu";
import { ALIGNMENTS } from "./note-formats";
import { t } from "@/lib/i18n";

type Block = { key: string; element: HTMLElement; top: number; start: number; compact: boolean; first: boolean; last: boolean };
type Drop = { target: Element; before: boolean; top: number; left: number; width: number };

function dropPosition(block: HTMLElement, y: number): Drop | undefined {
  const root = block.parentElement;
  if (!root) return;
  const candidates = [...root.children];
  const next = candidates.find((element) => {
    const bounds = element.getBoundingClientRect();
    return y < bounds.top + bounds.height / 2;
  });
  const target = next ?? candidates.at(-1);
  if (!target || target === block || next === block.nextElementSibling) return;
  const { top, bottom, left, width } = target.getBoundingClientRect();
  return { target, before: !!next, top: next ? top - 4 : bottom + 4, left, width };
}

export function NoteBlockTools({ editor }: { editor: lexical.LexicalEditor }) {
  const [block, setBlock] = useState<Block>();
  const [opened, setOpened] = useState(false);
  const tools = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; moved: boolean } | null>(null);
  const [drop, setDrop] = useState<Drop>();

  useEffect(() => editor.registerRootListener((root) => {
    const scroll = root?.closest<HTMLElement>(".notes-document-scroll");
    if (!root || !scroll || opened) return;
    const hide = () => { setBlock(undefined); setDrop(undefined); drag.current = null; };
    const move = (event: PointerEvent) => {
      if (event.buttons || event.pointerType === "touch" || tools.current?.contains(event.target as Node)) return;
      const rect = root.getBoundingClientRect();
      const pane = scroll.getBoundingClientRect();
      const rtl = getComputedStyle(root).direction === "rtl";
      const compact = (rtl ? pane.right - rect.right : rect.left - pane.left) < 56;
      const width = compact ? 24 : 48;
      const start = rtl ? rect.right + 4 : rect.left - 4 - width;
      const target = document.elementFromPoint(Math.max(rect.left + 4, Math.min(rect.right - 4, event.clientX)), event.clientY);
      const element = target?.closest<HTMLElement>(".notes-prose > *");
      if (!element || element.parentElement !== root) { hide(); return; }
      const key = editor.read(() => lexical.$getNearestNodeFromDOMNode(element)?.getKey());
      if (!key) return;
      const bounds = element.getBoundingClientRect();
      const top = bounds.top + Math.min(12, (bounds.height - 26) / 2);
      if (top < pane.top || start < pane.left || start + width > pane.right) { hide(); return; }
      setBlock((old) => old?.element === element && old.top === top && old.start === start && old.compact === compact ? old :
        { key, element, top, start, compact, first: !element.previousElementSibling, last: !element.nextElementSibling });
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
    if (action === "add") {
      editor.dispatchCommand(showBlockMenu, block.key);
      setBlock(undefined);
      return;
    }
    editor.update(() => {
      const node = lexical.$getNodeByKey(block.key);
      if (!node) return;
      if (action === "delete") {
        node.remove();
        if (lexical.$getRoot().isEmpty()) lexical.$getRoot().append(lexical.$createParagraphNode());
      }
      if (action === "up") node.getPreviousSibling()?.insertBefore(node);
      if (action === "down") node.getNextSibling()?.insertAfter(node);
    }, { tag: lexical.HISTORY_PUSH_TAG });
    setBlock(undefined);
  }
  return createPortal(<div ref={tools} className="notes-block-tools" style={{ top: block.top, left: block.start }}
    onPointerDown={(event) => {
      const grip = (event.target as Element).closest("button[aria-haspopup]");
      if (opened || event.button !== 0 || !grip) return;
      event.preventDefault();
      grip.setPointerCapture(event.pointerId);
      drag.current = { y: event.clientY, moved: false };
    }}
    onPointerMove={(event) => {
      const gesture = drag.current;
      if (!gesture || !event.buttons || (!gesture.moved && Math.abs(event.clientY - gesture.y) < 3)) return;
      gesture.moved = true;
      setDrop(dropPosition(block.element, event.clientY));
    }}
    onPointerCancel={() => { drag.current = null; setDrop(undefined); }}
    onPointerUp={() => {
      const moved = drag.current?.moved;
      drag.current = null;
      if (!moved) return;
      if (drop) editor.update(() => {
        const node = lexical.$getNodeByKey(block.key);
        const target = lexical.$getNearestNodeFromDOMNode(drop.target);
        if (!node || !target || node.is(target)) return;
        if (drop.before) target.insertBefore(node);
        else target.insertAfter(node);
      }, { tag: lexical.HISTORY_PUSH_TAG });
      setDrop(undefined);
      setBlock(undefined);
    }}>
    {drop && <div className="pointer-events-none fixed h-0.5 rounded bg-accent" style={{ left: drop.left, top: drop.top, width: drop.width }} />}
    {!block.compact && <button type="button" title={t("notes.addBlock")} aria-label={t("notes.addBlock")}
      onPointerDown={(event) => event.preventDefault()} onClick={() => change("add")}><Plus size={14} aria-hidden="true" /></button>}
    <SidebarPopoverMenu ariaLabel={t("notes.blockMenu")} triggerTitle={t("notes.blockMenu")} placement="below"
      onOpenChange={setOpened} renderTrigger={() => <GripVertical size={14} aria-hidden="true" />}
      items={[
        ...block.compact ? [{ key: "add", label: t("notes.addBlock"), icon: <Plus size={16} aria-hidden="true" />, onSelect: () => change("add") }] : [],
        ...block.element.matches("p,h1,h2,h3,h4,h5,h6") ? ALIGNMENTS.map(({ value, icon: Icon, label }) => ({
          key: value, label: t(label), icon: <Icon size={16} aria-hidden="true" />,
          active: block.element.style.textAlign === value,
          onSelect: () => {
            editor.update(() => {
              const node = lexical.$getNodeByKey(block.key);
              if (lexical.$isElementNode(node)) node.setFormat(value);
            }, { tag: lexical.HISTORY_PUSH_TAG });
            setBlock(undefined);
          },
        })) : [],
        { key: "up", label: t("notes.moveUp"), icon: <ArrowUp size={16} aria-hidden="true" />, disabled: block.first, onSelect: () => change("up") },
        { key: "down", label: t("notes.moveDown"), icon: <ArrowDown size={16} aria-hidden="true" />, disabled: block.last, onSelect: () => change("down") },
        { key: "delete", label: t("common.delete"), icon: <Trash2 size={16} aria-hidden="true" />, onSelect: () => change("delete") },
      ]} />
  </div>, document.body);
}
