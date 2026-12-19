import { ArrowUpRight, Pin } from "lucide-react";
import { useEffect, useState } from "react";
import { mediaArtwork, type MediaEntry, type MediaWork } from "../../../../shared/media-library";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { MediaArtwork, mediaProgress, mediaStatusLabel, mediaType, mediaTypes } from "./MediaPresentation";

export function MediaShowcaseArtwork({ work }: { work?: MediaWork }) {
  const backdrop = mediaArtwork(work?.backdrop ?? null, "w1280");
  const poster = mediaArtwork(work?.poster ?? null, "w780");
  const [frame, setFrame] = useState<{ current: string; previous?: string }>();

  useEffect(() => {
    const source = backdrop ?? poster;
    if (!source) {
      setFrame(undefined);
      return;
    }
    const image = new Image();
    image.referrerPolicy = "no-referrer";
    image.onload = () => setFrame((last) => last?.current === image.src ? last : { current: image.src, previous: last?.current });
    image.onerror = () => {
      if (poster && image.src !== poster) image.src = poster;
      else setFrame(undefined);
    };
    image.src = source;
    return () => { image.onload = null; image.onerror = null; };
  }, [backdrop, poster]);

  return (
    <div className="media-backdrop pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {frame?.previous && <img className="media-backdrop-image" src={frame.previous} alt="" referrerPolicy="no-referrer" />}
      {frame && <img key={frame.current} className="media-backdrop-image media-backdrop-enter" src={frame.current} alt="" referrerPolicy="no-referrer" />}
      <div className="media-backdrop-blur absolute inset-0" />
      <div className="media-backdrop-shade absolute inset-0" />
    </div>
  );
}

export function MediaShowcaseInfo({ work, entry, onOpen }: { work: MediaWork; entry?: MediaEntry; onOpen: () => void }) {
  const context = [t(mediaTypes[mediaType(work)]), work.year, entry?.demo && t("mediaLibrary.demo")].filter(Boolean).join(" · ");
  const status = entry && mediaStatusLabel(entry.status, entry.lastQueriedAt !== null);
  return (
    <div className="media-showcase-info grid min-w-0 content-end justify-items-start gap-3 py-3">
      <p className="text-xs font-medium text-ink-secondary">{context}</p>
      <h2 className="max-w-full truncate pb-1 text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl" title={work.title} dir="auto">{work.title}</h2>
      {(status || entry?.progress || work.nextEpisode?.airDate) && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-secondary">
          {status && <span>{status}</span>}
          {entry?.progress && <span className="font-medium text-ink">{mediaProgress(entry.progress)}</span>}
          {work.nextEpisode?.airDate && <span>{t("mediaLibrary.nextEpisode")} <time dateTime={work.nextEpisode.airDate} className="tabular-nums">{work.nextEpisode.airDate}</time></span>}
        </div>
      )}
      <button type="button" onClick={onOpen} className="ui-button ui-button-sm ui-button-pill ui-button-primary mt-1">
        {t("mediaLibrary.details")}<ArrowUpRight size={15} className="rtl:-scale-x-100" aria-hidden="true" />
      </button>
    </div>
  );
}

export function MediaShelfCard({ work, entry, active, onFocus, onSelect }: {
  work: MediaWork; entry?: MediaEntry; active: boolean; onFocus: () => void; onSelect: () => void;
}) {
  return (
    <button type="button" aria-pressed={active} onClick={onSelect}
      onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) onFocus(); }} title={work.title}
      className="media-shelf-card min-w-0 shrink-0 snap-start rounded-lg text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      <div className={cn("media-shelf-poster relative overflow-hidden rounded-lg ring-offset-2 ring-offset-app",
        active ? "ring-2 ring-ink" : "ring-1 ring-ink/[0.15]")}>
        <MediaArtwork path={work.poster ?? work.backdrop} fallbackPath={work.poster ? work.backdrop : null} decorative />
        {entry?.pinned && <span className="absolute end-2 top-2 grid size-6 place-items-center rounded-full bg-app/80 text-ink" title={t("mediaLibrary.pin")}>
          <Pin size={12} aria-hidden="true" />
        </span>}
      </div>
      <h3 className={cn("mt-2 truncate text-xs font-medium", active ? "text-ink" : "text-ink-secondary")} dir="auto">{work.title}</h3>
      {entry?.demo && <span className="sr-only">{t("mediaLibrary.demo")}</span>}
    </button>
  );
}
