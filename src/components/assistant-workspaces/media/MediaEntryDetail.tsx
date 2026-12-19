import { useState, type FormEvent } from "react";
import { Images, Pin, RefreshCw, Trash2 } from "lucide-react";
import { MEDIA_STATUSES, mediaArtwork, type MediaEntry, type MediaEpisode, type MediaImages, type MediaPatch, type MediaStatus } from "../../../../shared/media-library";
import { t } from "@/lib/i18n";
import { mediaCommand, mediaError, tmdbLanguage } from "./media-api";
import { MediaArtwork, MediaDialog, mediaButton, mediaField, mediaProgress, mediaSubtitle, statusLabels } from "./MediaPresentation";

function EpisodeLine({ label, episode }: { label: string; episode: MediaEpisode | null }) {
  return <div className="flex flex-wrap justify-between gap-x-3 gap-y-1"><dt>{label}</dt><dd className="font-medium text-ink">{episode
    ? <>{mediaProgress(episode)}{episode.airDate ? <time dateTime={episode.airDate}> · {episode.airDate}</time> : null}</> : "—"}</dd></div>;
}

function Gallery({ images }: { images: MediaImages }) {
  return (
    <div className="grid gap-4">
      {(["posters", "backdrops"] as const).map((kind) => <section key={kind} aria-label={t(kind === "posters" ? "mediaLibrary.posters" : "mediaLibrary.backdrops")}>
        <h3 className="mb-2 text-sm font-medium">{t(kind === "posters" ? "mediaLibrary.posters" : "mediaLibrary.backdrops")}</h3>
        {!images[kind].length ? <p className="text-sm text-ink-tertiary">{t("mediaLibrary.noImages")}</p> :
          <div className={kind === "posters" ? "grid grid-cols-3 gap-2 sm:grid-cols-4" : "grid grid-cols-2 gap-2"}>
            {images[kind].map((image) => <a key={image.path} href={mediaArtwork(image.path, "original") ?? undefined} target="_blank" rel="noreferrer"
              aria-label={`${t(kind === "posters" ? "mediaLibrary.posters" : "mediaLibrary.backdrops")} ${image.width} × ${image.height}`}
              title={`${image.width} × ${image.height}`} className="overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-focus">
              <MediaArtwork path={image.path} wide={kind === "backdrops"} decorative />
            </a>)}
          </div>}
      </section>)}
    </div>
  );
}

export function MediaEntryDetail({ botId, entry, onClose, onSaved, onRefreshed, onRemoved }: {
  botId: string; entry: MediaEntry; onClose: () => void; onSaved: () => void; onRefreshed: (entry: MediaEntry) => void; onRemoved: (entry: MediaEntry) => void;
}) {
  const { work } = entry;
  const [status, setStatus] = useState<MediaStatus | "">(entry.status ?? "");
  const [pinned, setPinned] = useState(entry.pinned);
  const [season, setSeason] = useState(String(entry.progress?.season ?? 1));
  const [episode, setEpisode] = useState(entry.progress ? String(entry.progress.episode) : "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [images, setImages] = useState<MediaImages | null>(null);

  const attempt = async (run: () => Promise<void>) => {
    if (pending) return;
    setError("");
    setPending(true);
    try { await run(); } catch (cause) { setError(mediaError(cause)); }
    finally { setPending(false); }
  };

  const patch: MediaPatch = {};
  if (status !== (entry.status ?? "")) patch.status = status || null;
  if (pinned !== entry.pinned) patch.pinned = pinned;
  if (work.kind === "tv") {
    const progress = episode.trim() ? { season: Number(season), episode: Number(episode) } : null;
    if (progress?.season !== entry.progress?.season || progress?.episode !== entry.progress?.episode) patch.progress = progress;
  }
  const dirty = Object.keys(patch).length > 0;
  const save = (event: FormEvent) => {
    event.preventDefault();
    void attempt(async () => {
      if (dirty) await mediaCommand(botId, { action: "update", id: entry.id, revision: entry.revision, patch });
      onSaved();
    });
  };

  const ref = work.tmdbId === null ? null : { kind: work.kind, id: work.tmdbId };
  return (
    <MediaDialog title={work.title} onClose={onClose}>
      {work.backdrop && <MediaArtwork path={work.backdrop} wide className="max-h-52" />}
      <div className="grid gap-5 p-5">
        <div className="flex gap-4">
          <div className="w-20 shrink-0 overflow-hidden rounded-lg"><MediaArtwork path={work.poster} /></div>
          <div className="min-w-0 space-y-2">
            <p className="text-xs text-ink-tertiary">{mediaSubtitle(work)}{work.originalTitle ? ` · ${work.originalTitle}` : ""}</p>
            {work.overview && <p className="text-sm leading-6 text-ink-secondary">{work.overview}</p>}
            {ref && <a className="text-xs text-accent underline" href={`https://www.themoviedb.org/${ref.kind}/${ref.id}`} target="_blank" rel="noreferrer">TMDB ↗</a>}
          </div>
        </div>
        {work.kind === "tv" && ref && (
          <div className="grid gap-2 rounded-xl bg-inset px-4 py-3">
            <h3 className="text-sm font-semibold">{t("mediaLibrary.airing")}</h3>
            <dl className="grid gap-1.5 text-xs text-ink-secondary">
              <EpisodeLine label={t("mediaLibrary.lastEpisode")} episode={work.lastEpisode} />
              <EpisodeLine label={t("mediaLibrary.nextEpisode")} episode={work.nextEpisode} />
              {work.totalEpisodes !== null && <div className="flex justify-between gap-3"><dt>{t("mediaLibrary.totalEpisodes")}</dt><dd className="font-medium text-ink">{work.totalEpisodes}</dd></div>}
            </dl>
          </div>
        )}
        <form onSubmit={save} className="grid gap-3">
          <h3 className="text-sm font-semibold">{t("mediaLibrary.myProgress")}</h3>
          {entry.demo && <p className="text-xs text-ink-secondary">{t("mediaLibrary.demoProgress")}</p>}
          <div className="flex flex-wrap gap-3">
            <label className="grid min-w-32 flex-1 gap-1 text-xs text-ink-secondary">{t("mediaLibrary.status")}
              <select className={mediaField} value={status} onChange={(event) => {
                const next = MEDIA_STATUSES.find((value) => value === event.target.value);
                setStatus(next ?? "");
              }}>
                <option value="">{t("mediaLibrary.status.none")}</option>
                {MEDIA_STATUSES.map((key) => <option key={key} value={key}>{t(statusLabels[key])}</option>)}
              </select>
            </label>
            {work.kind === "tv" && <>
              <label className="grid w-20 gap-1 text-xs text-ink-secondary">{t("mediaLibrary.season")}<input className={mediaField} type="number" min="0" max="999" required={Boolean(episode)} value={season} onChange={(event) => setSeason(event.target.value)} /></label>
              <label className="grid w-24 gap-1 text-xs text-ink-secondary">{t("mediaLibrary.watchedEpisode")}<input className={mediaField} type="number" min="1" max="99999" value={episode} onChange={(event) => setEpisode(event.target.value)} placeholder="—" /></label>
            </>}
          </div>
          <label className="flex w-fit items-center gap-2 text-sm text-ink-secondary"><input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} /><Pin size={14} aria-hidden="true" />{t("mediaLibrary.pin")}</label>
          <div className="flex flex-wrap items-center gap-2">
            {ref && <>
              <button type="button" className={mediaButton} disabled={pending || Boolean(images)} onClick={() => void attempt(async () => setImages(await mediaCommand<MediaImages>(botId, { action: "images", ref })))}><Images size={14} />{t("mediaLibrary.gallery")}</button>
              <button type="button" className={mediaButton} disabled={pending || dirty} onClick={() => void attempt(async () => {
                onRefreshed(await mediaCommand<MediaEntry>(botId, { action: "refresh", id: entry.id, language: tmdbLanguage() }));
              })}><RefreshCw size={14} />{t("mediaLibrary.refreshMetadata")}</button>
            </>}
            <button type="button" className={mediaButton + " text-danger"} disabled={pending} onClick={() => void attempt(async () => {
              onRemoved(await mediaCommand<MediaEntry>(botId, { action: "remove", id: entry.id, revision: entry.revision }));
            })}><Trash2 size={14} />{t("mediaLibrary.remove")}</button>
            <button type="submit" className={mediaButton + " ui-button-primary ml-auto"} disabled={pending}>{t("mediaLibrary.save")}</button>
          </div>
        </form>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {images && <Gallery images={images} />}
      </div>
    </MediaDialog>
  );
}
