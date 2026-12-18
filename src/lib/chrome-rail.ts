const bridge = () => (typeof window === "undefined" ? undefined : window.ogb?.rail);

/** Tells main whether the page draws the window's frame so macOS traffic lights align with the top bar. */
export function sayFrameDrawn(drawn = true): void {
  void bridge()?.drawsFrame?.(drawn)?.catch(() => {});
}
