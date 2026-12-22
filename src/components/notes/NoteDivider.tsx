import { useLayoutEffect, useRef } from "react";
import { t } from "@/lib/i18n";

const MIN = 168;
const MAX = 320;
const STORAGE_KEY = "domi.notes.sidebarWidth";

export function NoteDivider({ controls }: { controls: string }) {
  const handle = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = handle.current!;
    const panel = element.parentElement!;
    try {
      const width = Number(localStorage.getItem(STORAGE_KEY));
      if (width >= MIN && width <= MAX) panel.style.setProperty("--notes-list-width", width + "px");
    } catch {}
    const update = () => element.setAttribute("aria-valuenow", String(panel.offsetWidth));
    const observer = new ResizeObserver(update);
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  function saveWidth() {
    const value = handle.current!.parentElement!.style.getPropertyValue("--notes-list-width");
    try {
      if (value) localStorage.setItem(STORAGE_KEY, String(parseFloat(value)));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  function resize(wanted?: number) {
    const panel = handle.current!.parentElement!;
    if (wanted == null) panel.style.removeProperty("--notes-list-width");
    else panel.style.setProperty("--notes-list-width", Math.min(MAX, Math.max(MIN, Math.round(wanted))) + "px");
  }

  return <div ref={handle} className="notes-divider" tabIndex={0} role="separator" aria-orientation="vertical"
    aria-label={t("sidebar.resize")} aria-controls={controls} aria-valuemin={MIN} aria-valuemax={MAX}
    onDoubleClick={() => { resize(); saveWidth(); }} onKeyDown={(event) => {
      if (event.key === "Home" || event.key === "End") resize(event.key === "Home" ? MIN : MAX);
      else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
        resize(event.currentTarget.parentElement!.offsetWidth + ((event.key === "ArrowLeft") !== rtl ? -12 : 12));
      } else return;
      saveWidth();
      event.preventDefault();
    }} onPointerDown={(event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
    }} onPointerMove={(event) => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const panel = event.currentTarget.parentElement!.getBoundingClientRect();
      const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
      resize(rtl ? panel.right - event.clientX : event.clientX - panel.left);
    }} onLostPointerCapture={saveWidth} />;
}
