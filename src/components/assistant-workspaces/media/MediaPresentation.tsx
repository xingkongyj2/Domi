import { Film, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { mediaArtwork, type MediaProgress, type MediaStatus, type MediaWork } from "../../../../shared/media-library";
import { Layer } from "@/components/Layer";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import "./media-library.css";

export const mediaField = "h-9 w-full min-w-0 rounded-lg bg-inset px-3 text-[13px] text-ink ring-1 ring-inset ring-ink/10 focus:ring-focus touch:h-10";
export const mediaButton = "ui-button touch:min-h-10";
export const statusLabels = {
  watchlist: "mediaLibrary.status.watchlist",
  watching: "mediaLibrary.status.watching",
  watched: "mediaLibrary.status.watched",
  queried: "mediaLibrary.status.queried",
} as const;

export function mediaProgress(progress: MediaProgress) {
  return t("mediaLibrary.episode", { season: String(progress.season), episode: String(progress.episode) });
}

export const mediaTypes = {
  movie: "mediaLibrary.movie", tv: "mediaLibrary.series", animation: "mediaLibrary.animation",
  documentary: "mediaLibrary.documentary", variety: "mediaLibrary.variety",
} as const;

export function mediaType(work: MediaWork): keyof typeof mediaTypes {
  if (work.genres?.includes(16)) return "animation";
  if (work.genres?.includes(99)) return "documentary";
  if (work.genres?.some((genre) => genre === 10764 || genre === 10767)) return "variety";
  return work.kind;
}

export function mediaSubtitle(work: MediaWork) {
  return [t(mediaTypes[mediaType(work)]), work.year, work.rating ? `TMDB ${work.rating.toFixed(1)}` : null].filter(Boolean).join(" · ");
}

export function mediaStatusLabel(status: MediaStatus | null, queried: boolean) {
  return status ? t(statusLabels[status]) : queried ? t(statusLabels.queried) : null;
}

export function MediaArtwork({ path, fallbackPath, wide = false, fill = false }: {
  path: string | null; fallbackPath?: string | null; wide?: boolean; fill?: boolean;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = mediaArtwork(path, wide ? "w780" : "w342");
  const fallback = mediaArtwork(fallbackPath ?? null, "w342");
  const url = [src, fallback].find((candidate) => candidate && !failed.includes(candidate));
  return (
    <div className={cn("grid w-full place-items-center overflow-hidden bg-inset text-ink-tertiary",
      fill ? "absolute inset-0" : cn("relative", wide ? "aspect-video" : "aspect-[2/3]"))} aria-hidden="true">
      {url
        ? <img src={url} alt="" referrerPolicy="no-referrer" loading="lazy"
            className="absolute inset-0 size-full object-cover" onError={() => setFailed((urls) => [...urls, url])} />
        : <Film className={fill ? "media-artwork-placeholder" : undefined} size={fill ? 30 : 24} aria-hidden="true" />}
    </div>
  );
}

export function MediaScene({ work }: { work: MediaWork }) {
  return (
    <>
      <MediaArtwork path={work.backdrop ?? work.poster} fallbackPath={work.backdrop ? work.poster : null} wide fill />
      <span aria-hidden="true" className="media-scene-blur pointer-events-none absolute inset-0" />
      <span aria-hidden="true" className="media-scene-shade pointer-events-none absolute inset-0" />
    </>
  );
}

export function MediaDialog({ title, work, onClose, children }: { title: string; work?: MediaWork; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDivElement>(null);
  useModalDialog(dialog, onClose);
  const hasArt = work && (work.backdrop || work.poster);
  return (
    <Layer modal>
      <div className="ui-scrim fixed inset-0 z-50 flex items-center justify-center p-3 md:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <div ref={dialog} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
          className="ui-modal flex max-h-full w-full max-w-[650px] flex-col overflow-hidden text-ink outline-none">
          <div className={cn(
            "relative flex shrink-0 justify-between gap-4 px-5",
            hasArt ? "media-scene min-h-[min(10rem,30dvh)] items-end pb-5 pt-16 sm:min-h-[min(14rem,32dvh)]" : "items-center pt-5",
          )}>
            {hasArt && <MediaScene work={work} />}
            <div className="media-scene-copy relative min-w-0">
              <h2 className="truncate text-[20px] font-semibold tracking-[-0.01em] text-ink" title={title} dir="auto">{title}</h2>
              {hasArt && <p className="mt-1 truncate text-xs text-ink-secondary">{mediaSubtitle(work)}</p>}
            </div>
            <button type="button" aria-label={t("common.close")}
              className={cn("ui-icon-button shrink-0 touch:size-10",
                hasArt && "absolute end-3 top-3 bg-app/90 text-ink hover:bg-app")}
              onClick={onClose}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto">{children}</div>
        </div>
      </div>
    </Layer>
  );
}
