import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { t } from "@/lib/i18n";
import { publishedAppId } from "@/lib/published-app-navigation";
import { scrollWithin } from "@/lib/scroll-within";
import { PHONE_LAYOUT, useMediaQuery } from "@/lib/use-media-query";
import { api, type ConfigStatus } from "@/state/store";
import { useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { shortcutLabel } from "../ShortcutHint";
import { SettingsLook } from "../SettingsPrimitives";
import type { SidebarNavigationSlot } from "../Sidebar";
import { SIDEBAR_GHOST_BUTTON } from "../SidebarSimpleTop";
import { ToolPageActions, ToolPageHeader } from "../ToolPageShell";
import { WorkspaceContent } from "../WorkspaceContent";
import { preloadSettingsPage, SettingsPageBody } from "./pages/SettingsPageBody";
import { useSwitchToComputer } from "./inert";
import { KEY_CATALOG, keyHidden, keyMatches, type KeyEntry } from "../keys/key-catalog";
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
  } else scrollWithin(scroller, block, "start", (header?.offsetHeight ?? 96) + 8);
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
  topBar?: boolean;
}

export function SettingsWindow({ navigation, topBar = false }: SettingsWindowProps = {}) {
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

  const keyHits = useMemo(() => (ctx.client || !query.trim() ? [] : KEY_CATALOG.filter((entry) => entry.section !== "ai" && !keyHidden(entry.id, config) && keyMatches(entry, query.trim().toLowerCase(), config)).slice(0, 8)), [ctx.client, query, config]);
  const openKey = (entry: KeyEntry) => { setQuery(""); setSearchInContent(false); setNarrowPage(true); dispatch(entry.uses ? openKeySettings(entry.uses, entry.id) : openKeySettings(entry.id)); };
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
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    if (!anchor) {
      scroller.scrollTop = 0;
      return;
    }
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
  }, [narrow, compact, navigation]);

  const standalone = navigation === undefined;
  useEffect(() => {
    if (!standalone) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => previousFocus?.focus({ preventScroll: true });
  }, [standalone]);

  useEffect(() => {
    const field = findSearch();
    if (field?.checkVisibility()) field.focus({ preventScroll: true });
    else contentRef.current?.focus({ preventScroll: true });
  }, [findSearch, showList, showSearch]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"], [role="alertdialog"]')].some((child) => child.getClientRects().length)) return;
      const typing = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement
        || (document.activeElement as HTMLElement | null)?.isContentEditable;
      if ((event.key === "/" && !typing) || (event.key.toLowerCase() === "f" && (event.metaKey || event.ctrlKey))) {
        event.preventDefault();
        const field = findSearch();
        if (field) { field.focus(); field.select(); }
        else if (narrow) setNarrowPage(false);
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
  const back = narrow && !showList ? sub?.onBack ?? (() => { setNarrowPage(false); setQuery(""); }) : close;
  const closeLabel = `${t("settings.close")} (${shortcutLabel("close-panel")})`;
  const closeButton = (
    <button type="button" onClick={close} aria-label={t("settings.close")} title={closeLabel} className={SIDEBAR_GHOST_BUTTON}>
      <X size={16} aria-hidden="true" />
    </button>
  );

  return (
    <SettingsLook.Provider value={true}>
      <SettingsShellContext.Provider value={shell}>
        {!narrow && navigation && createPortal(
          <SettingsNav {...navProps} compact={compact} onSearch={() => setSearchInContent(true)} />, navigation.node,
        )}
        {!narrow && standalone && <div className="contents" ref={standaloneNavRef}><SettingsNav {...navProps} /></div>}
        <WorkspaceContent ref={contentRef} data-settings-inline data-settings-look="simple" aria-labelledby="app-settings-title" tabIndex={-1}
          data-settings-page-open={target.page}
          className="overflow-hidden text-ink outline-none">
          <span id="app-settings-title" className="sr-only">{t("settings.title")}</span>
          {(narrow || (navigation !== undefined && !topBar)) && (
            <ToolPageHeader besideSidebar={!narrow} backLabel={narrow && !showList ? sub?.back ?? t("settings.backTo") : t("settings.close")} onBack={back}>
              <h1 className="min-w-0 flex-1 truncate text-[17px] font-semibold leading-6 tracking-tight text-ink">
                {narrow && !showList ? sub?.short ?? sub?.title ?? pageLabel(page, ctx.desktop) : t("settings.title")}
              </h1>
              {narrow && !showList && <ToolPageActions>{closeButton}</ToolPageActions>}
            </ToolPageHeader>
          )}
          {showList ? <SettingsNav {...navProps} /> : showSearch ? (
            <SettingsNav {...navProps} searchOnly onClose={closeSearch} />
          ) : appDetail ? (
            <div data-settings-page-body={target.page} className="flex min-h-0 flex-1 flex-col">
              <SettingsPageBody key={target.page} page={target.page} />
            </div>
          ) : (
            <div ref={scrollRef} data-settings-scroll data-settings-content=""
              className="min-h-0 flex-1 overflow-y-auto px-4 pb-12 [scrollbar-gutter:stable] md:px-6">
              <div className="mx-auto flex w-full max-w-[580px] flex-col">
                <SettingsPageHeader page={page} ctx={ctx} place={place} narrow={narrow} missing={missing} sub={sub} action={headerAction} />
                <div key={target.page} data-settings-page-body={target.page} className="flex flex-col gap-6">
                  {page.owner === "place" && config === null
                    ? unreachable ? <SettingsUnreachable place={place.name} onRetry={() => void api<ConfigStatus>("/api/config").then((config) => dispatch({ type: "configStatus", config })).catch(() => {})} />
                      : <><SettingsSkeletonCard place={place.name} /><SettingsSkeletonCard place={place.name} /></>
                    : <SettingsPageBody page={target.page} />}
                </div>
              </div>
            </div>
          )}
        </WorkspaceContent>
      </SettingsShellContext.Provider>
    </SettingsLook.Provider>
  );
}
