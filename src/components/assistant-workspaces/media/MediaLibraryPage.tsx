import { Film, Image as ImageIcon, Loader2, Pin, Plus, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { MEDIA_STATUSES, type MediaEntry, type MediaSearchResult, type MediaWork } from "../../../../shared/media-library";
import { ToolPage, ToolPageHeader, TOOL_PAGE_TITLE } from "@/components/ToolPageShell";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { useActiveLocale } from "@/lib/use-active-locale";
import { useStoreDispatch } from "@/state/store-select";
import { mediaCommand, mediaError, tmdbLanguage, useMediaLibrary } from "./media-api";
import { MediaEntryDetail } from "./MediaEntryDetail";
import { MediaRecordForm } from "./MediaForms";
import { MediaArtwork, MediaStatusLabel, mediaButton, mediaProgress, mediaSubtitle, mediaType, mediaTypes, statusLabels } from "./MediaPresentation";

const filters = ["all", "queried", ...MEDIA_STATUSES] as const;
type Filter = typeof filters[number];

function MediaCard({ work, entry, onOpen }: { work: MediaWork; entry?: MediaEntry; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen}
      className="group flex min-w-0 flex-col gap-2.5 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-focus">
      <div className="relative w-full overflow-hidden rounded-xl ring-1 ring-inset ring-hairline transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none">
        <MediaArtwork path={work.poster} decorative />
        {entry?.pinned && <div className="absolute end-2 top-2 rounded-full bg-panel p-1.5 text-ink" title={t("mediaLibrary.pin")}><Pin size={13} fill="currentColor" /></div>}
      </div>
      <div className="grid w-full gap-1 px-0.5 pb-2">
        <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-ink">{work.title}</h3>
        <p className="text-xs text-ink-tertiary">{mediaSubtitle(work)}</p>
        {entry && <div className="flex flex-wrap items-center gap-1.5">
          <MediaStatusLabel status={entry.status} queried={entry.lastQueriedAt !== null} />
          {entry.demo && <span className="text-[11px] text-ink-tertiary">{t("mediaLibrary.demo")}</span>}
          {entry.progress && <span className="text-[11px] text-ink-secondary">{mediaProgress(entry.progress)}</span>}
        </div>}
      </div>
    </button>
  );
}

function FeaturedTitle({ entry, onOpen }: { entry: MediaEntry; onOpen: () => void }) {
  const { work } = entry;
  return (
    <button type="button" onClick={onOpen} className="grid w-full overflow-hidden rounded-2xl border border-hairline bg-card text-left focus-visible:outline-2 focus-visible:outline-focus sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className="flex min-w-0 flex-col justify-center gap-2 p-4 sm:p-6">
        <div className="flex items-center gap-2">
          {entry.pinned && <Pin size={14} className="text-ink-secondary" aria-label={t("mediaLibrary.pin")} />}
          <MediaStatusLabel status={entry.status} queried={entry.lastQueriedAt !== null} />
          {entry.demo && <span className="text-xs text-ink-tertiary">{t("mediaLibrary.demo")}</span>}
        </div>
        <h2 className="line-clamp-2 text-xl font-semibold leading-tight tracking-tight text-ink sm:text-2xl">{work.title}</h2>
        <p className="text-xs text-ink-secondary">{mediaSubtitle(work)}{entry.progress && ` · ${mediaProgress(entry.progress)}`}</p>
        {work.nextEpisode?.airDate && <p className="text-xs text-ink-tertiary">{t("mediaLibrary.nextEpisode")} · <time dateTime={work.nextEpisode.airDate}>{work.nextEpisode.airDate}</time></p>}
      </div>
      <MediaArtwork path={work.backdrop} fallbackPath={work.poster} wide decorative className="max-h-52" />
    </button>
  );
}

export function MediaLibraryPage({ botId, reserveCaption }: { botId: string; reserveCaption: boolean }) {
  useActiveLocale();
  const dispatch = useStoreDispatch();
  const { snapshot, error: loadError, refresh } = useMediaLibrary(botId);
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState<{ query: string; result: MediaSearchResult } | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [type, setType] = useState<keyof typeof mediaTypes | "all">("all");
  const [selected, setSelected] = useState<MediaEntry | null>(null);
  const [adding, setAdding] = useState(false);
  const [removed, setRemoved] = useState<MediaEntry | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const entries = snapshot?.entries ?? [];
  const hasDemo = entries.some((entry) => entry.demo);
  const filtered = entries.filter((item) => (type === "all" || mediaType(item.work) === type) &&
    (filter === "all" || (filter === "queried" ? item.lastQueriedAt !== null : item.status === filter)));
  const featured = filter === "all" && type === "all" && !searched ? entries.find((entry) => entry.work.backdrop && (entry.pinned || entry.status === "watching")) : undefined;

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
    if (!title || pending) return;
    setSearched(null);
    void attempt(async () => {
      const result = await mediaCommand<MediaSearchResult>(botId, { action: "search", query: title, language: tmdbLanguage() });
      setSearched({ query: title, result });
      if (result.recorded) refresh();
    });
  };
  const openMatch = (work: MediaWork) => {
    if (work.tmdbId === null) return;
    const cached = searched?.result.recorded;
    if (cached?.work.tmdbId === work.tmdbId && cached.work.kind === work.kind) {
      setSelected(entries.find((entry) => entry.id === cached.id) ?? cached);
      return;
    }
    const ref = { id: work.tmdbId, kind: work.kind };
    void attempt(async () => openRecord(await mediaCommand<MediaEntry>(botId, { action: "lookup", ref, language: tmdbLanguage() })));
  };
  const title = t("mediaLibrary.title");

  return (
    <ToolPage label={title}>
      <ToolPageHeader backLabel={t("mediaLibrary.back")} onBack={() => dispatch({ type: "select", id: botId })} reserveCaption={reserveCaption}>
        <Film size={17} className="text-ink-secondary" aria-hidden="true" />
        <h1 className={TOOL_PAGE_TITLE}>{title}</h1>
      </ToolPageHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-5 md:px-7 md:py-7">
          <form className="flex flex-wrap gap-2" onSubmit={search}>
            <label className="flex min-h-10 min-w-36 basis-full items-center gap-2 sm:flex-1 rounded-xl border border-hairline bg-composer px-3 text-ink-secondary focus-within:border-focus">
              <Search size={16} aria-hidden="true" />
              <input className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-tertiary" maxLength={240}
                aria-label={t("mediaLibrary.searchPlaceholder")} placeholder={t("mediaLibrary.searchPlaceholder")} value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <button type="submit" className={mediaButton + " ui-button-primary"} disabled={!query.trim() || pending}>{pending && <Loader2 size={14} className="animate-spin" />}{t("mediaLibrary.search")}</button>
            <button type="button" className={mediaButton} onClick={() => setAdding(true)}><Plus size={15} aria-hidden="true" />{t("mediaLibrary.manual")}</button>
          </form>

          {error && <p className="rounded-xl bg-inset px-4 py-3 text-sm text-danger" role="alert">{error}</p>}
          {loadError != null && <div className="flex flex-wrap items-center gap-2 rounded-xl bg-inset px-4 py-3 text-sm text-danger" role="alert">
            {mediaError(loadError)}<button type="button" onClick={refresh} className={mediaButton}>{t("mediaLibrary.retry")}</button>
          </div>}
          {removed && <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl bg-inset px-4 py-2 text-sm text-ink-secondary">
            {t("mediaLibrary.removed", { title: removed.work.title })}
            <button type="button" className={mediaButton} disabled={pending} onClick={() => void attempt(async () => {
              await mediaCommand(botId, { action: "restore", id: removed.id, revision: removed.revision });
              setRemoved(null);
              refresh();
            })}>{t("mediaLibrary.undo")}</button>
          </div>}

          {searched && <section className="grid gap-3 rounded-2xl border border-hairline bg-card p-4" aria-label={t("mediaLibrary.searchResults", { query: searched.query })}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-ink">{t("mediaLibrary.searchResults", { query: searched.query })}</h2>
              <button type="button" className={mediaButton} onClick={() => setSearched(null)}>{t("common.close")}</button>
            </div>
            {searched.result.matches.length ? <div className="grid grid-cols-[repeat(auto-fill,minmax(105px,1fr))] gap-3">
              {searched.result.matches.map((work) => <MediaCard key={`${work.kind}:${work.tmdbId}`} work={work} onOpen={() => openMatch(work)} />)}
            </div> : <p className="text-sm text-ink-tertiary">{t("mediaLibrary.noMatches")}</p>}
          </section>}

          {featured && <FeaturedTitle entry={featured} onOpen={() => setSelected(featured)} />}
          <section className="grid gap-3" aria-label={t("mediaLibrary.collection")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-ink">{t("mediaLibrary.collection")}</h2>
                {hasDemo && <button type="button" className={mediaButton} disabled={pending} onClick={() => void attempt(async () => {
                  await mediaCommand(botId, { action: "clearDemo" });
                  if (removed?.demo) setRemoved(null);
                  refresh();
                })}>{t("mediaLibrary.clearDemo")}</button>}
              </div>
              <div role="group" aria-label={t("mediaLibrary.filter")} className="flex flex-wrap gap-1">
                {filters.map((key) => <button key={key} type="button" aria-pressed={filter === key}
                  onClick={() => setFilter(key)} className={cn("rounded-full px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-focus",
                    filter === key ? "bg-ink text-app" : "bg-inset text-ink-secondary hover:text-ink")}>
                  {t(key === "all" ? "mediaLibrary.all" : statusLabels[key])}
                </button>)}
                <select className="max-w-full rounded-lg bg-inset px-2 text-xs text-ink-secondary focus-visible:outline-2 focus-visible:outline-focus"
                  aria-label={t("mediaLibrary.kind")} value={type} onChange={(event) => {
                    const next = event.target.value;
                    setType(Object.hasOwn(mediaTypes, next) ? next as keyof typeof mediaTypes : "all");
                  }}>
                  <option value="all">{t("mediaLibrary.allTypes")}</option>
                  {Object.entries(mediaTypes).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
                </select>
              </div>
            </div>
            {!snapshot && !loadError && <p role="status" className="flex items-center gap-2 text-sm text-ink-secondary"><Loader2 size={14} className="animate-spin" />{t("mediaLibrary.loading")}</p>}
            {snapshot && !filtered.length && <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-hairline px-5 py-10 text-center">
              <ImageIcon size={23} className="text-ink-tertiary" aria-hidden="true" />
              <p className="text-sm font-medium text-ink">{t(filter === "all" && type === "all" ? "mediaLibrary.empty" : "mediaLibrary.emptyFilter")}</p>
              {filter === "all" && type === "all" && <p className="text-xs leading-5 text-ink-tertiary">{t("mediaLibrary.emptyHint")}</p>}
            </div>}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-3 sm:gap-4">
              {filtered.map((entry) => <MediaCard key={entry.id} work={entry.work} entry={entry} onOpen={() => setSelected(entry)} />)}
            </div>
          </section>
          <footer className="flex flex-wrap items-center gap-2 border-t border-hairline pt-3 text-[11px] text-ink-tertiary">
            <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">
              <img className="w-12" alt="TMDB" src="https://www.themoviedb.org/assets/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg" referrerPolicy="no-referrer" />
            </a>
            {t("mediaLibrary.credit")}
          </footer>
        </div>
      </div>
      {adding && <MediaRecordForm botId={botId} initialTitle={query} onClose={() => setAdding(false)} onRecord={openRecord} />}
      {selected && <MediaEntryDetail key={selected.revision} botId={botId} entry={selected} onClose={() => setSelected(null)}
        onSaved={() => { setSelected(null); refresh(); }} onRefreshed={openRecord} onRemoved={(entry) => { setSelected(null); setRemoved(entry); refresh(); }} />}
    </ToolPage>
  );
}
