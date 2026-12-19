const EDGE = 8;
const GAP = 6;

export function noteSelectionRect(root: HTMLElement, atCaret?: HTMLElement | null): DOMRect | null {
  const selection = window.getSelection();
  if (!selection?.rangeCount || !root.contains(selection.anchorNode) || !root.contains(selection.focusNode)) return null;
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  const anchor = rect.height ? rect : atCaret?.getBoundingClientRect();
  const scroller = root.closest(".notes-document-scroll")?.getBoundingClientRect();
  if (!anchor || (scroller && (anchor.top >= scroller.bottom || anchor.bottom <= scroller.top))) return null;
  return anchor;
}

export function notePopoverPosition(rect: DOMRect, width: number, height: number, topLimit?: number) {
  const viewport = window.visualViewport;
  const start = viewport?.offsetTop ?? 0;
  const left = viewport?.offsetLeft ?? 0;
  const end = start + (viewport?.height ?? window.innerHeight);
  const availableWidth = (viewport?.width ?? window.innerWidth) - EDGE * 2;
  const above = Math.max(0, rect.top - Math.max(start, topLimit ?? start) - EDGE - GAP);
  const below = Math.max(0, end - rect.bottom - EDGE - GAP);
  const openAbove = topLimit !== undefined ? above >= height || above > below : below < height && above > below;
  const actualWidth = Math.min(width, availableWidth);
  return {
    left: Math.max(left + EDGE, Math.min(rect.left, left + EDGE + availableWidth - actualWidth)),
    top: openAbove ? rect.top - GAP : rect.bottom + GAP,
    width: actualWidth,
    maxHeight: openAbove ? above : below,
    transform: openAbove ? "translateY(-100%)" : undefined,
  };
}

export function watchNoteViewport(update: () => void): () => void {
  window.addEventListener("scroll", update, true);
  window.addEventListener("resize", update);
  window.visualViewport?.addEventListener("resize", update);
  window.visualViewport?.addEventListener("scroll", update);
  return () => {
    window.removeEventListener("scroll", update, true);
    window.removeEventListener("resize", update);
    window.visualViewport?.removeEventListener("resize", update);
    window.visualViewport?.removeEventListener("scroll", update);
  };
}
