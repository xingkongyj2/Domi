import type { CSSProperties, PointerEvent } from "react";

export const WORKSPACE_CARD = "overflow-hidden rounded-2xl bg-app shadow-(--shadow-workspace-panel)";
export const HOME_CARD = `${WORKSPACE_CARD} home-bento-card relative isolate min-w-0 p-5 sm:p-6`;
export const HOME_CARD_INTERACTIVE = "home-bento-card-interactive";
export const HOME_CARD_TITLE = "flex min-w-0 items-center gap-2 text-[13px] font-medium leading-5 text-ink-secondary";
export const HOME_CARD_LINK = "inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-md text-start text-[13px] font-medium text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

export function homeCardDelay(ms: number): CSSProperties {
  return { "--home-card-delay": `${ms}ms` } as CSSProperties;
}

export function onHomeCardSpotlight(event: PointerEvent<HTMLElement>): void {
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  card.style.setProperty("--home-spot-x", `${Math.round(event.clientX - rect.left)}px`);
  card.style.setProperty("--home-spot-y", `${Math.round(event.clientY - rect.top)}px`);
}
