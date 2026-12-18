import { useCallback, useRef, type MouseEvent } from "react";
import { useOptionalStoreRef } from "@/state/store-ref";
import { openExternalLink } from "./app-links";
import { openAppPreview, type AppPreview } from "./app-preview";
import { showable } from "./published-apps";

export function publishedLink(_href: string | null | undefined): AppPreview | null {
  return null;
}

const SIDE_PANELS = ["toggleComputer", "toggleSettings", "toggleInspector", "toggleActivity"] as const;

type SidePanelDispatch = (action: { type: (typeof SIDE_PANELS)[number]; open: false }) => void;

/** Closes every panel on the chat's right side, so a preview can take that side. */
export function closeSidePanels(dispatch: SidePanelDispatch): void {
  for (const type of SIDE_PANELS) dispatch({ type, open: false });
}

/** Shows a published app beside the open conversation, in place of any other panel on that side. */
export function showAppBesideChat(dispatch: SidePanelDispatch, preview: AppPreview): void {
  closeSidePanels(dispatch);
  openAppPreview(preview);
}

export function usePageOpener(options: { beside?: boolean } = {}): (url: string) => void {
  // Outside the app's store (a message drawn on its own) there is no panel: the page opens outside the chat.
  const store = useOptionalStoreRef();
  const latest = useRef(store);
  latest.current = store;
  const beside = options.beside === true;
  return useCallback((url: string) => {
    const app = latest.current;
    const preview = app && beside && showable(url, window.location.origin) ? publishedLink(url) : null;
    if (app && preview) return showAppBesideChat(app.dispatch, preview);
    void openExternalLink(url).catch(() => {});
  }, [beside]);
}

/** A page link's click opens it like the card's Open; a click its hover card already took stays taken. */
export function withPageOpen<T extends { onClick?: (event: MouseEvent<HTMLElement>) => void }>(href: string | undefined, open: (url: string) => void, anchor: T): T {
  if (!publishedLink(href)) return anchor;
  const link = href as string;
  return { ...anchor, onClick: (event: MouseEvent<HTMLElement>) => {
    anchor.onClick?.(event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    open(link);
  } };
}
