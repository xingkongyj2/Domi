import { useLayoutEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";

const MIN = 168;
const MAX = 320;
const STORAGE_KEY = "domi.notes.sidebarWidth";

function initialWidth() {
  try {
    const width = Number(localStorage.getItem(STORAGE_KEY));
    if (width >= MIN && width <= MAX) return width;
  } catch {}
}

export function NoteDivider({ controls }: { controls: string }) {
  const handle = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initialWidth);
  useLayoutEffect(() => {
    const element = handle.current!;
    const panel = element.parentElement!;
    if (width) panel.style.setProperty("--notes-list-width", width + "px");
    else panel.style.removeProperty("--notes-list-width");
    const update = () => element.setAttribute("aria-valuenow", String(panel.offsetWidth));
    const observer = new ResizeObserver(update);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [width]);

  function resize(wanted?: number) {
    const value = wanted == null ? undefined : Math.min(MAX, Math.max(MIN, Math.round(wanted)));
    setWidth(value);
    try {
      if (value) localStorage.setItem(STORAGE_KEY, String(value));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  return <div ref={handle} className="notes-divider" tabIndex={0} role="separator" aria-orientation="vertical"
    aria-label={t("sidebar.resize")} aria-controls={controls} aria-valuemin={MIN} aria-valuemax={MAX}
    onDoubleClick={() => resize()} onKeyDown={(event) => {
      if (event.key === "Home" || event.key === "End") resize(event.key === "Home" ? MIN : MAX);
      else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
        resize(event.currentTarget.parentElement!.offsetWidth + ((event.key === "ArrowLeft") !== rtl ? -12 : 12));
      } else return;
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
    }} />;
}
