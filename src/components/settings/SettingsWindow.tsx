import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { t } from "@/lib/i18n";
import { publishedAppId } from "@/lib/published-app-navigation";
import { scrollWithin } from "@/lib/scroll-within";
import { readSettingsPosition, rememberSettingsPosition, settingsTab } from "@/lib/settings-position";
import { PHONE_LAYOUT, useMediaQuery } from "@/lib/use-media-query";
import { api, type ConfigStatus } from "@/state/store";
import { useStoreDispatch, useStoreSelector } from "@/state/store-select";
import type { WindowDragProps } from "../DesktopCapabilities";
import { NavigationIcon } from "../NavigationIcon";
import { SettingsLook } from "../SettingsPrimitives";
import type { SidebarNavigationSlot } from "../Sidebar";
import { SettingsCloseButton } from "../SidebarSimpleTop";
import { ToolPageHeaderFrame } from "../ToolPageShell";
import { WorkspaceContent } from "../WorkspaceContent";
import { preloadSettingsPage, SettingsPageBody } from "./pages/SettingsPageBody";
import { useSwitchToComputer } from "./inert";
import { API_PROVIDER_ORDER } from "../../../shared/api-providers";
import { keyEntry, keyMatches, type KeyEntry } from "../keys/key-catalog";
import { openKeySettings } from "../keys/key-focus";
import { useSettingsContext, useSettingsPlace } from "./settings-context";
import { pageById, resolveSettingsTarget, searchSettings, visiblePages, type SearchHit, type SettingsPageId } from "./settings-index";
import { SettingsShellContext, type SettingsShell, type SettingsSub } from "./settings-shell";
import { SettingsNav, hitLabel, pageLabel } from "./SettingsNav";
import { SettingsPageHeader } from "./SettingsPageHeader";
import { SettingsSkeletonCard, SettingsUnreachable } from "./SettingsStates";

const OPENED = "omb-settings-opened";

function markOpened(): void {
  try { if (!localStorage.getItem(OPENED)) localStorage.setItem(OPENED, String(Date.now())); } catch { /* storage may be blocked */ }
}

function trackPosition(scroller: HTMLElement, page: SettingsPageId, anchor: string | null) {
  const saved = readSettingsPosition();
  const tab = settingsTab(page, anchor);
  const jump = anchor && !tab;
  let offset = saved?.page === page && saved.tab === tab ? saved.scrollTop : 0;
  let applied = scroller.scrollTop;
  if (jump) offset = applied;
  let resize: ResizeObserver | undefined;
  const restore = () => {
    scroller.scrollTop = offset;
    applied = scroller.scrollTop;
    if (applied >= offset - 1) resize?.disconnect();
  };
  const record = () => {
    if (scroller.scrollTop === applied) return;
    resize?.disconnect();
    offset = scroller.scrollTop;
    applied = offset;
  };
  if (!jump) restore();
  const body = scroller.querySelector("[data-settings-page-body]");
  if (body && applied < offset - 1) {
    resize = new ResizeObserver(restore);
    resize.observe(body);
  }
  const save = () => {
    if (scroller.isConnected) record();
    rememberSettingsPosition({ page, scrollTop: offset, tab });
  };
  scroller.addEventListener("scroll", record);
  window.addEventListener("pagehide", save);
  return () => {
    resize?.disconnect();
    scroller.removeEventListener("scroll", record);
    window.removeEventListener("pagehide", save);
    save();
  };
}

/** Opening a found row: scroll the pane (only the pane) to it, focus its control and mark it for a moment. */
function revealAnchor(scroller: HTMLElement, anchor: string): (() => void) | undefined {
  const block = scroller.querySelector<HTMLElement>(`[data-settings-block="${CSS.escape(anchor)}"]`);
  if (!block) return;
  // A row (a block drawn as `contents` has no box of its own) lands a third of the way down the pane, focused and lit.
  const target = getComputedStyle(block).display === "contents" ? block.firstElementChild as HTMLElement | null ?? block : block;
  const header = scroller.querySelector<HTMLElement>("[data-settings-header]");
  const isRow = target !== block || block.matches("[data-setting-row], [data-setting-row] *");
  if (isRow) {
    const top = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    scroller.scrollTop = Math.max(0, top - scroller.clientHeight / 3);
    target.querySelector<HTMLElement>("input, select, textarea, button")?.focus({ preventScroll: true });
  } else scrollWithin(scroller, block, "start", (header?.offsetHeight ?? 0) + 8);
  target.setAttribute("data-settings-highlight", "");
  const clearHighlight = () => target.removeAttribute("data-settings-highlight");
  const timer = window.setTimeout(clearHighlight, 1200);
  return () => {
    window.clearTimeout(timer);
    clearHighlight();
  };
}

export interface SettingsWindowProps {
  navigation?: SidebarNavigationSlot | null;
  dragProps?: WindowDragProps;
}

export function SettingsWindow({ navigation, dragProps }: SettingsWindowProps = {}) {
  const section = useStoreSelector((state) => state.appSettingsSection), config = useStoreSelector((state) => state.config);
  const unreachable = useStoreSelector((state) => Boolean(state.error)), dispatch = useStoreDispatch();
  const ctx = useSettingsContext();
  const place = useSettingsPlace();
  const narrow = useMediaQuery(PHONE_LAYOUT, false);
  const target = resolveSettingsTarget(section, ctx);
  const sectionAnchor = useStoreSelector((state) => state.appSettingsAnchor);
  const anchor = sectionAnchor ?? target.anchor ?? null;
  const [narrowPage, setNarrowPage] = useState(section !== "overview");
  const [query, setQuery] = useState("");
  const [searchInContent, setSearchInContent] = useState(false);
  const focusListSearch = useRef(false);
  const [sub, setSub] = useState<SettingsSub | null>(null);
  const [headerAction, setHeaderAction] = useState<ReactNode | null>(null);
  const pages = visiblePages(ctx);
  const page = pageById(target.page);
  const contentRef = useRef<HTMLElement>(null);
  const standaloneNavRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNarrowPage((open) => open || section !== "overview");
    setSearchInContent(false);
  }, [section, anchor]);
  useEffect(() => window.ogb?.onOpenAppSettings?.(() => { setQuery(""); setSearchInContent(false); }), []);
  useEffect(markOpened, []);
  useEffect(() => {
    const common: SettingsPageId[] = ["ai", "appearance"];
    let cancelled = false;
    const warmNext = (index: number) => {
      if (cancelled || index >= common.length) return;
      void preloadSettingsPage(common[index]!).catch(() => {}).finally(() => {
        if (!cancelled) warmNext(index + 1);
      });
    };
    const timer = window.setTimeout(() => warmNext(0), 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const hits = useMemo(() => searchSettings(query, ctx, (entry) => hitLabel({ entry, elsewhere: false, score: 0 }, ctx.desktop),
    (candidate) => pageLabel(candidate, ctx.desktop)), [query, ctx]);

  const keyHits = useMemo(() => (ctx.client || !query.trim() ? [] : API_PROVIDER_ORDER.map(keyEntry).filter((entry) => keyMatches(entry, query))), [ctx.client, query]);
  const openKey = (entry: KeyEntry) => { setQuery(""); setSearchInContent(false); setNarrowPage(true); dispatch(openKeySettings(entry.id)); };
  const computer = useSwitchToComputer();
  const close = useCallback(() => dispatch({ type: "toggleAppSettings", open: false }), [dispatch]);
  const go = (next: SettingsPageId, nextAnchor?: string) => {
    setNarrowPage(true);
    setSearchInContent(false);
    dispatch({ type: "toggleAppSettings", open: true, section: next, anchor: nextAnchor });
  };
  const openHit = (hit: SearchHit) => {
    const entry = hit.entry;
    if (entry.jump === "automations") { close(); dispatch({ type: "showRoutines", view: "list" }); return; }
    if (entry.jump === "shortcuts") { close(); dispatch({ type: "toggleShortcuts", open: true }); return; }
    if (entry.jump === "bot") { close(); return; }
    if (hit.elsewhere) { computer.open?.(); return; }
    go(entry.page, entry.anchor);
  };
  const appDetail = target.page === "publishedApps" && publishedAppId(anchor) !== null;
  const showList = narrow && !narrowPage;
  const compact = !narrow && navigation?.compact === true;
  const showSearch = compact && searchInContent;
  useLayoutEffect(() => {
    if (showList || showSearch) return;
    if (scrollRef.current) return trackPosition(scrollRef.current, target.page, anchor);
    rememberSettingsPosition({ page: target.page, scrollTop: 0 });
  }, [anchor, target.page, showList, showSearch]);
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || !anchor || settingsTab(target.page, anchor)) return;
    let clear = revealAnchor(scroller, anchor);
    if (clear) return clear;
    const observer = new MutationObserver(() => {
      clear = revealAnchor(scroller, anchor);
      if (clear) observer.disconnect();
    });
    observer.observe(scroller, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      clear?.();
    };
  }, [anchor, target.page, showList, showSearch]);
  const findSearch = useCallback(() => {
    const root = !narrow && !compact
      ? navigation?.node ?? standaloneNavRef.current
      : contentRef.current;
    return root?.querySelector<HTMLInputElement>("[data-settings-search]");
  }, [narrow, compact, navigation?.node]);

  const standalone = navigation === undefined;
  useEffect(() => {
    if (!standalone) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => previousFocus?.focus({ preventScroll: true });
  }, [standalone]);

  useEffect(() => {
    if (showSearch || (showList && focusListSearch.current)) {
      focusListSearch.current = false;
      findSearch()?.focus({ preventScroll: true });
    } else if (document.activeElement === contentRef.current || !contentRef.current?.contains(document.activeElement)) {
      const nav = navigation?.node ?? standaloneNavRef.current;
      const selected = nav?.querySelector<HTMLElement>('[data-settings-page][aria-current="page"]');
      if (selected) selected.focus();
      else contentRef.current?.focus({ preventScroll: true });
    }
  }, [findSearch, navigation?.node, showList, showSearch]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"]')].some((child) => child.getClientRects().length)) return;
      const typing = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement
        || (document.activeElement as HTMLElement | null)?.isContentEditable;
      if ((event.key === "/" && !typing) || (event.key.toLowerCase() === "f" && (event.metaKey || event.ctrlKey))) {
        event.preventDefault();
        const field = findSearch();
        if (field) { field.focus(); field.select(); }
        else if (narrow) { focusListSearch.current = true; setNarrowPage(false); }
        else if (compact) setSearchInContent(true);
        return;
      }
      if (event.key === "Escape") { event.preventDefault(); close(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, findSearch, narrow, compact]);

  const shell: SettingsShell = { ctx, place, page: target.page, anchor, go, narrow, setSub, setHeaderAction };
  const missing = target.missing ? pageLabel(pageById(target.missing), ctx.desktop) : undefined;
  const navProps = { ctx, place, pages, current: narrow ? null : target.page, query, hits, narrow, searchOpen: showSearch,
    onQuery: setQuery, onOpen: go, onHit: openHit, keyHits, onKey: openKey, onClose: close };
  const closeSearch = () => { setSearchInContent(false); setQuery(""); };
  const back = sub?.onBack ?? (() => { setNarrowPage(false); setQuery(""); });
  const backLabel = sub?.back ?? t("settings.backTo");
  const narrowTitle = showList ? t("settings.title") : sub?.short ?? sub?.title ?? pageLabel(page, ctx.desktop);

  return (
    <SettingsLook.Provider value={true}>
      <SettingsShellContext.Provider value={shell}>
        {!narrow && navigation && createPortal(
          <SettingsNav {...navProps} hasHeader={navigation.hasHeader} compact={compact} onSearch={() => setSearchInContent(true)} />, navigation.node,
        )}
        {!narrow && standalone && <div className="contents" ref={standaloneNavRef}><SettingsNav {...navProps} /></div>}
        <WorkspaceContent ref={contentRef} data-settings-inline data-settings-look="simple" aria-labelledby="app-settings-title" tabIndex={-1}
          data-settings-page-open={target.page}
          className="overflow-hidden text-ink outline-none">
          <span id="app-settings-title" className="sr-only">{t("settings.title")}</span>
          {narrow && (
            <ToolPageHeaderFrame besideSidebar={false} className="gap-1 data-[caption-inset]:pe-4">
              <SettingsCloseButton onClose={close} done={!showList} />
              {!showList && (
                <button type="button" onClick={back} aria-label={backLabel} title={backLabel} className="ui-icon-button shrink-0 touch:size-10">
                  <NavigationIcon name="back" className="rtl:-scale-x-100" />
                </button>
              )}
              <h1 title={narrowTitle} className="ms-1 min-w-0 flex-1 truncate text-[17px] font-semibold leading-6 tracking-[-0.01em] text-ink">
                {narrowTitle}
              </h1>
            </ToolPageHeaderFrame>
          )}
          {showList ? <SettingsNav {...navProps} /> : showSearch ? (
            <SettingsNav {...navProps} searchOnly onClose={closeSearch} />
          ) : appDetail ? (
            <div data-settings-page-body={target.page} className="flex min-h-0 flex-1 flex-col">
              <SettingsPageBody key={target.page} page={target.page} />
            </div>
          ) : (
            <div ref={scrollRef} data-settings-scroll data-settings-content=""
              className="min-h-0 flex-1 overflow-y-auto pb-12 [overflow-anchor:none] [scrollbar-gutter:stable] md:scroll-pt-16">
              <SettingsPageHeader page={page} ctx={ctx} place={place} narrow={narrow} missing={missing} sub={sub} action={headerAction} dragProps={dragProps} />
              <div key={target.page} data-settings-page-body={target.page} className="flex flex-col gap-6">
                {page.owner === "place" && config === null
                  ? unreachable ? <SettingsUnreachable place={place.name} onRetry={() => void api<ConfigStatus>("/api/config").then((config) => dispatch({ type: "configStatus", config })).catch(() => {})} />
                    : <><SettingsSkeletonCard place={place.name} /><SettingsSkeletonCard place={place.name} /></>
                  : <SettingsPageBody page={target.page} />}
              </div>
            </div>
          )}
        </WorkspaceContent>
      </SettingsShellContext.Provider>
    </SettingsLook.Provider>
  );
}
