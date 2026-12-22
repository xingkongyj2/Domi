import { AlignLeft, ChevronsLeft } from "lucide-react";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { usePopoverDismiss } from "@/hooks/use-popover-dismiss";
import { t } from "@/lib/i18n";
import { modelMenuKey, modelMenuPointerMove } from "../model-menu-keys";
import type { Typeahead } from "@/lib/menu-keys";

type Item = { title: string; element: HTMLElement; depth: number };

export function NoteOutline({ container }: { container: RefObject<HTMLDivElement | null> }) {
  const boundary = useRef<HTMLDivElement>(null);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const typed = useRef<Typeahead | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const close = () => { setOpen(false); trigger.current?.focus({ preventScroll: true }); };
  usePopoverDismiss(open, boundary, close);

  useEffect(() => {
    const frame = container.current;
    if (!frame) return;
    const update = () => {
      const headings = [...frame.querySelectorAll<HTMLElement>(".notes-title, .notes-prose > :is(h1,h2,h3,h4,h5,h6)")];
      const list = headings.map((element) => ({
        element,
        title: element instanceof HTMLTextAreaElement ? element.value.trim() : element.textContent.trim(),
        depth: element instanceof HTMLTextAreaElement ? 1 : Number(element.tagName[1]),
      })).filter(({ title }) => title);
      setItems(list);
    };
    update();
    const watcher = new MutationObserver(update);
    watcher.observe(frame, { characterData: true, childList: true, subtree: true });
    const title = frame.querySelector(".notes-title");
    title?.addEventListener("input", update);
    return () => { watcher.disconnect(); title?.removeEventListener("input", update); };
  }, [container]);
  useEffect(() => {
    if (!open || !items.length) return;
    const scroller = items[0].element.closest(".notes-document-scroll");
    if (!scroller) return;
    const update = () => {
      const top = scroller.getBoundingClientRect().top + 60;
      setActive(Math.max(0, items.findLastIndex(({ element }) => element.getBoundingClientRect().top <= top)));
    };
    update();
    scroller.addEventListener("scroll", update);
    return () => scroller.removeEventListener("scroll", update);
  }, [items, open]);

  if (items.length < 2) return null;
  const level = Math.min(...items.slice(1).map((item) => item.depth));
  return <div ref={boundary} className="notes-outline" data-open={open || undefined}>
    <button type="button" ref={trigger} className="ui-icon-button" aria-label={t("notes.outline")} title={t("notes.outline")}
      aria-controls={id} aria-expanded={open} onClick={() => setOpen(!open)}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setOpen(true);
          requestAnimationFrame(() => boundary.current?.querySelector<HTMLElement>("[data-menu-row]")?.focus());
        }
      }}>
      {open ? <ChevronsLeft size={16} className="rtl:rotate-180" aria-hidden="true" /> : <AlignLeft size={16} aria-hidden="true" />}
    </button>
    <nav id={id} hidden={!open} aria-label={t("notes.outline")} onPointerMove={modelMenuPointerMove}
      onKeyDown={(event) => modelMenuKey(event, { typed, query: "", close })}>
      {items.map(({ element, title, depth }, index) => (
        <button type="button" key={index} data-menu-row="" title={title} aria-current={active === index ? "location" : undefined}
          style={{ paddingInlineStart: 12 + Math.max(0, depth - level) * 12 }}
          className="block w-full truncate rounded-md py-1.5 pe-3 text-start text-[13px] text-ink-secondary hover:bg-menu-hover aria-current:font-semibold aria-current:text-ink"
          onClick={() => { element.scrollIntoView({ block: "start" }); close(); }}>
          <bdi>{title}</bdi>
        </button>
      ))}
    </nav>
  </div>;
}
