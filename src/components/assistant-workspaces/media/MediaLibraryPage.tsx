import { ArrowRight, ChevronLeft, ChevronRight, Image as ImageIcon, Loader2, MessageCircle, Plus, Search, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MEDIA_STATUSES, type MediaEntry, type MediaResourceResults as ResourceResults, type MediaSearchResult, type MediaWork } from "../../../../shared/media-library";
import { ToolPage, ToolPageHeaderFrame, TOOL_PAGE_TITLE } from "@/components/ToolPageShell";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { useActiveLocale } from "@/lib/use-active-locale";
import { useStoreDispatch } from "@/state/store-select";
import { mediaCommand, mediaError, searchMediaResources, tmdbLanguage, useMediaLibrary } from "./media-api";
import { MediaEntryDetail } from "./MediaEntryDetail";
import { MediaRecordForm } from "./MediaForms";
import { mediaType, mediaTypes, statusLabels } from "./MediaPresentation";
import { MediaShelfCard, MediaShowcaseArtwork, MediaShowcaseInfo } from "./MediaTitleCards";
import { MediaResourceResults } from "./MediaResourceResults";

const filters = ["all", "queried", ...MEDIA_STATUSES] as const;
type Filter = typeof filters[number];
type ShelfTitle = { key: string; work: MediaWork; entry?: MediaEntry };
type MediaSearch = {
  query: string;
  result?: MediaSearchResult;
  metadataError?: string;
  resources?: ResourceResults;
  resourcesFailed?: boolean;
};

const shelfArrow = "grid size-8 shrink-0 place-items-center rounded-full bg-ink/[0.08] text-ink-secondary hover:bg-ink/[0.14] hover:text-ink disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-focus touch:size-10";
const canvasButton = "inline-flex min-h-8 shrink-0 items-center justify-center gap-1.5 rounded-full bg-app/70 px-3 text-xs font-medium text-ink ring-1 ring-inset ring-ink/15 backdrop-blur-md hover:bg-app focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-40 touch:min-h-10";
const toolbarButton = "ui-icon-button grid size-9 shrink-0 place-items-center rounded-full text-ink-secondary hover:bg-ink/[0.08] hover:text-ink focus-visible:outline-2 focus-visible:outline-focus touch:size-11";

export function MediaLibraryPage({ botId, reserveCaption }: { botId: string; reserveCaption: boolean }) {
  useActiveLocale();
  const dispatch = useStoreDispatch();
  const { snapshot, error: loadError, refresh } = useMediaLibrary(botId);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchToggle = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState<MediaSearch | null>(null);
  const searchRequest = useRef<AbortController | null>(null);
  useEffect(() => () => searchRequest.current?.abort(), [botId]);
  const [filter, setFilter] = useState<Filter>("all");
  const [type, setType] = useState<keyof typeof mediaTypes | "all">("all");
  const [selected, setSelected] = useState<MediaEntry | null>(null);
  const [activeKey, setActiveKey] = useState<string>();
  const shelf = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState(false);
  const [removed, setRemoved] = useState<MediaEntry | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const entries = snapshot?.entries ?? [];
  const hasDemo = entries.some((entry) => entry.demo);
  const filtered = entries.filter((item) => (type === "all" || mediaType(item.work) === type) &&
    (filter === "all" || (filter === "queried" ? item.lastQueriedAt !== null : item.status === filter)));
  const titles: ShelfTitle[] = searched
    ? (searched.result?.matches ?? []).map((work) => ({ key: `search:${work.kind}:${work.tmdbId}`, work }))
    : filtered.map((entry) => ({ key: entry.id, work: entry.work, entry }));
  const index = titles.findIndex((title) => title.key === activeKey);
  const activeIndex = index < 0 ? 0 : index;
  const active = titles[activeIndex];
  useLayoutEffect(() => {
    if (activeKey) {
      shelf.current?.querySelector('button[aria-pressed="true"]')?.scrollIntoView({ inline: "nearest", block: "nearest" });
    }
  }, [activeKey]);
  const metadataLoading = Boolean(searched && !searched.result && !searched.metadataError);
  const resourcesLoading = Boolean(searched && !searched.resources && !searched.resourcesFailed);
  const searching = metadataLoading || resourcesLoading;

  const attempt = async (run: () => Promise<void>) => {
    if (pending) return;
    setError("");
    setPending(true);
    try { await run(); } catch (cause) { setError(mediaError(cause)); }
    finally { setPending(false); }
  };
  const openRecord = (entry: MediaEntry) => {
    setSelected(entry);
    setAdding(false);
    refresh();
  };
  const search = (event: FormEvent) => {
    event.preventDefault();
    const title = query.trim();
    if (!title || pending || (searching && title === searched?.query)) return;
    searchRequest.current?.abort();
    const controller = new AbortController();
    searchRequest.current = controller;
    setError("");
    setActiveKey(undefined);
    setSearched({ query: title });
    const update = (change: Omit<Partial<MediaSearch>, "query">) => {
      if (!controller.signal.aborted) setSearched((previous) => previous ? { ...previous, ...change } : previous);
    };
    void mediaCommand<MediaSearchResult>(botId, { action: "search", query: title, language: tmdbLanguage() }, controller.signal).then(
      (result) => {
        update({ result });
        if (result.recorded && !controller.signal.aborted) refresh();
      },
      (cause: unknown) => update({ metadataError: mediaError(cause) }),
    );
    void searchMediaResources(botId, title, controller.signal).then(
      (resources) => update({ resources }),
      () => update({ resourcesFailed: true }),
    );
  };
  const closeSearch = () => {
    searchRequest.current?.abort();
    setActiveKey(undefined);
    setSearched(null);
  };
  const openMatch = (work: MediaWork) => {
    if (work.tmdbId === null) return;
    const cached = searched?.result?.recorded;
    if (cached?.work.tmdbId === work.tmdbId && cached.work.kind === work.kind) {
      setSelected(entries.find((entry) => entry.id === cached.id) ?? cached);
      return;
    }
    const ref = { id: work.tmdbId, kind: work.kind };
    void attempt(async () => openRecord(await mediaCommand<MediaEntry>(botId, { action: "lookup", ref, language: tmdbLanguage() })));
  };
  const openTitle = ({ work, entry }: ShelfTitle) => {
    if (entry) setSelected(entry);
    else openMatch(work);
  };
  const move = (step: number, focus: boolean) => {
    const nextIndex = activeIndex + step;
    const next = titles[nextIndex];
    if (!next) return;
    setActiveKey(next.key);
    if (focus) shelf.current?.querySelectorAll("button")[nextIndex]?.focus({ preventScroll: true });
  };
  const browse = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    event.preventDefault();
    move((event.key === "ArrowRight") !== rtl ? 1 : -1, true);
  };

  const title = t("mediaLibrary.title");
  const section = searched ? t("mediaLibrary.resources.metadata") : t("mediaLibrary.collection");
  const shelfNavigation = titles.length > 1 && <div className="flex shrink-0 items-center gap-2">
    <button type="button" aria-label={t("mediaLibrary.previousTitle")} className={shelfArrow} disabled={activeIndex === 0}
      onClick={() => move(-1, false)}><ChevronLeft size={16} className="rtl:-scale-x-100" aria-hidden="true" /></button>
    <button type="button" aria-label={t("mediaLibrary.nextTitle")} className={shelfArrow} disabled={activeIndex === titles.length - 1}
      onClick={() => move(1, false)}><ChevronRight size={16} className="rtl:-scale-x-100" aria-hidden="true" /></button>
  </div>;

  return (
    <ToolPage label={title}>
      <div data-skin="midnight" className="media-library-canvas relative isolate flex min-h-0 flex-1 flex-col overflow-hidden bg-app text-ink">
        <MediaShowcaseArtwork work={active?.work} />
        <ToolPageHeaderFrame reserveCaption={reserveCaption} className="media-toolbar-header relative border-b-0 bg-transparent">
          <div className="media-toolbar mx-auto w-full max-w-7xl">
            <h1 className={cn(TOOL_PAGE_TITLE, "media-toolbar-title truncate")} title={title}>{title}</h1>
            <div className="flex items-center gap-1">
              <button type="button" className={toolbarButton} aria-label={t("mediaLibrary.back")} title={t("mediaLibrary.back")}
                onClick={() => dispatch({ type: "select", id: botId })}>
                <MessageCircle size={18} aria-hidden="true" />
              </button>
              <button type="button" className={toolbarButton} aria-label={t("mediaLibrary.manual")} title={t("mediaLibrary.manual")} onClick={() => setAdding(true)}>
                <Plus size={19} aria-hidden="true" />
              </button>
              <button type="button" ref={searchToggle} className={cn(toolbarButton, searchOpen && "bg-ink/[0.12] text-ink")}
                aria-label={t("mediaLibrary.search")} title={t("mediaLibrary.search")} aria-expanded={searchOpen}
                aria-controls="media-toolbar-search" onClick={() => setSearchOpen((open) => !open)}>
                <Search size={18} aria-hidden="true" />
              </button>
            </div>
            <div id="media-toolbar-search" className="media-toolbar-search min-w-0" hidden={!searchOpen}>
              {searchOpen && <form className="motion-safe:animate-fade-in flex h-9 min-w-0 items-center gap-2 rounded-lg bg-app/80 ps-3 pe-1 text-ink-secondary ring-1 ring-inset ring-ink/15 backdrop-blur-md focus-within:ring-focus touch:h-11"
                role="search" onSubmit={search} onKeyDown={(event) => {
                  if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  event.stopPropagation();
                  setSearchOpen(false);
                  searchToggle.current?.focus();
                }}>
                <input autoFocus type="search" enterKeyHint="search" maxLength={240}
                  className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-secondary"
                  aria-label={t("mediaLibrary.searchPlaceholder")} placeholder={t("mediaLibrary.searchPlaceholder")}
                  value={query} onChange={(event) => setQuery(event.target.value)} />
                <button type="submit" aria-label={t("mediaLibrary.search")} title={t("mediaLibrary.search")}
                  disabled={!query.trim() || pending || (searching && query.trim() === searched?.query)}
                  className="grid size-8 shrink-0 place-items-center rounded-md text-ink-secondary hover:bg-ink/[0.08] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-focus">
                  {searching && query.trim() === searched?.query
                    ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    : <ArrowRight size={15} className="rtl:-scale-x-100" aria-hidden="true" />}
                </button>
              </form>}
            </div>
          </div>
        </ToolPageHeaderFrame>

        <div className="relative min-h-0 flex-1 overflow-y-auto">
          <div className="media-library-content mx-auto flex min-h-full w-full max-w-7xl flex-col gap-4 pb-4 md:pb-6">
            {error && <p className="rounded-lg bg-app/80 px-4 py-3 text-sm text-danger" role="alert">{error}</p>}
            {loadError != null && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-app/80 px-4 py-3 text-sm text-danger" role="alert">
              {mediaError(loadError)}<button type="button" onClick={refresh} className={canvasButton}>{t("mediaLibrary.retry")}</button>
            </div>}
            {removed && <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg bg-app/80 px-4 py-2 text-sm text-ink-secondary">
              {t("mediaLibrary.removed", { title: removed.work.title })}
              <button type="button" className={canvasButton} disabled={pending} onClick={() => void attempt(async () => {
                await mediaCommand(botId, { action: "restore", id: removed.id, revision: removed.revision });
                setRemoved(null);
                refresh();
              })}>{t("mediaLibrary.undo")}</button>
            </div>}

            {searched && <section className="grid gap-2" aria-labelledby="media-search-title">
              <div className="flex items-center justify-between gap-2">
                <h2 id="media-search-title" className="min-w-0 break-words text-[17px] font-semibold tracking-tight">
                  {t("mediaLibrary.searchResults", { query: searched.query })}
                </h2>
                <button type="button" aria-label={t("common.close")} title={t("common.close")} className={shelfArrow}
                  onClick={closeSearch}><X size={16} aria-hidden="true" /></button>
              </div>
              <MediaResourceResults key={searched.query} query={searched.query} results={searched.resources} failed={searched.resourcesFailed} />
            </section>}

            <section className="media-library-shelf-section grid" aria-label={section}>
              {searched ? <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="min-w-0 truncate text-[17px] font-semibold tracking-tight text-ink" title={section}>{section}</h2>
                {shelfNavigation}
              </div> : <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div role="group" aria-label={t("mediaLibrary.filter")} className="flex flex-wrap items-center gap-1 sm:gap-2">
                  {filters.map((key) => <button key={key} type="button" aria-pressed={filter === key}
                    onClick={() => { setFilter(key); setActiveKey(undefined); shelf.current?.scrollTo({ left: 0 }); }} className={cn(
                      "min-h-8 rounded-full px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-focus sm:px-4 touch:min-h-10",
                      filter === key ? "bg-ink/[0.16] text-ink" : "text-ink-secondary hover:bg-ink/[0.08] hover:text-ink",
                    )}>
                    {t(key === "all" ? "mediaLibrary.all" : statusLabels[key])}
                  </button>)}
                </div>
                <div className="flex max-w-full items-center gap-2">
                  <select className="min-w-0 rounded-md bg-transparent py-2 text-xs text-ink-secondary focus-visible:outline-2 focus-visible:outline-focus"
                    aria-label={t("mediaLibrary.kind")} value={type} onChange={(event) => {
                      const next = event.target.value;
                      setType(Object.hasOwn(mediaTypes, next) ? next as keyof typeof mediaTypes : "all");
                      setActiveKey(undefined);
                      shelf.current?.scrollTo({ left: 0 });
                    }}>
                    <option value="all">{t("mediaLibrary.allTypes")}</option>
                    {Object.entries(mediaTypes).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
                  </select>
                  {shelfNavigation}
                </div>
              </div>}
              {(!searched && !snapshot && !loadError || metadataLoading) && <p role="status" className="flex items-center gap-2 text-sm text-ink-secondary">
                <Loader2 size={14} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                {t(metadataLoading ? "mediaLibrary.resources.metadataLoading" : "mediaLibrary.loading")}
              </p>}
              {searched?.metadataError && <p className="py-2 text-sm text-danger" role="alert">{searched.metadataError}</p>}
              {searched?.result && !titles.length && <p className="py-6 text-sm text-ink-secondary">{t("mediaLibrary.noMatches")}</p>}
              {snapshot && !searched && !titles.length && <div className="grid justify-items-start gap-2 py-8 text-start sm:py-12">
                <ImageIcon size={23} className="text-ink-tertiary" aria-hidden="true" />
                <p className="text-sm font-medium text-ink">{t(filter === "all" && type === "all" ? "mediaLibrary.empty" : "mediaLibrary.emptyFilter")}</p>
                {filter === "all" && type === "all" && <p className="text-xs leading-5 text-ink-tertiary">{t("mediaLibrary.emptyHint")}</p>}
              </div>}
              {titles.length > 0 && <div ref={shelf} key={searched?.query ?? "library"} onKeyDown={browse}
                className="media-shelf -mx-1 flex min-w-0 snap-x items-center overflow-x-auto px-1 py-2">
                {titles.map((item) => <MediaShelfCard key={item.key} work={item.work} entry={item.entry} active={item.key === active?.key}
                  onFocus={() => setActiveKey(item.key)} onSelect={() => {
                    if (item.key === active?.key) openTitle(item);
                    else setActiveKey(item.key);
                  }} />)}
              </div>}
            </section>
            {active && <MediaShowcaseInfo work={active.work} entry={active.entry} onOpen={() => openTitle(active)} />}
            <footer className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-ink-tertiary">
              <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">
                <img className="w-12" alt="TMDB" src="https://www.themoviedb.org/assets/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg" referrerPolicy="no-referrer" />
              </a>
              <span>{t("mediaLibrary.credit")}</span>
              {hasDemo && <button type="button" className="ms-auto min-h-8 rounded-md hover:text-ink focus-visible:outline-2 focus-visible:outline-focus touch:min-h-10"
                disabled={pending} onClick={() => void attempt(async () => {
                  await mediaCommand(botId, { action: "clearDemo" });
                  if (removed?.demo) setRemoved(null);
                  refresh();
                })}>{t("mediaLibrary.clearDemo")}</button>}
            </footer>
          </div>
        </div>
      </div>
      {adding && <MediaRecordForm botId={botId} initialTitle={query} onClose={() => setAdding(false)} onRecord={openRecord} />}
      {selected && <MediaEntryDetail key={selected.revision} botId={botId} entry={selected} onClose={() => setSelected(null)}
        onSaved={() => { setSelected(null); refresh(); }} onRefreshed={openRecord} onRemoved={(entry) => { setSelected(null); setRemoved(entry); refresh(); }} />}
    </ToolPage>
  );
}
