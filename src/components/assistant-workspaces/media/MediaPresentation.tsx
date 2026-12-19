import { Film, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { mediaArtwork, type MediaProgress, type MediaStatus, type MediaWork } from "../../../../shared/media-library";
import { Layer } from "@/components/Layer";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";

export const mediaField = "min-w-0 w-full rounded-xl border border-hairline bg-composer px-3 py-2 text-sm text-ink outline-none focus:border-focus";
export const mediaButton = "ui-button ui-button-sm ui-button-pill min-h-8";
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

export function MediaStatusLabel({ status, queried }: { status: MediaStatus | null; queried: boolean }) {
  if (!status && !queried) return null;
  return <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium",
    status === "watching" ? "bg-accent/10 text-accent" : "bg-inset text-ink-secondary")}>{t(statusLabels[status ?? "queried"])}</span>;
}

export function MediaArtwork({ path, fallbackPath, wide = false, decorative = false, className }: {
  path: string | null; fallbackPath?: string | null; wide?: boolean; decorative?: boolean; className?: string;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = mediaArtwork(path, wide ? "w780" : "w342");
  const fallback = mediaArtwork(fallbackPath ?? null, "w342");
  const url = [src, fallback].find((candidate) => candidate && !failed.includes(candidate));
  const label = t(wide ? "mediaLibrary.backdrops" : "mediaLibrary.posters");
  return (
    <div className={cn("relative grid w-full place-items-center overflow-hidden bg-inset text-ink-tertiary", wide ? "aspect-video" : "aspect-[2/3]", className)}>
      {url
        ? <img src={url} alt={decorative ? "" : label} referrerPolicy="no-referrer" loading="lazy" className="absolute inset-0 size-full object-cover" onError={() => setFailed((urls) => [...urls, url])} />
        : <Film size={wide ? 30 : 24} strokeWidth={1.5} aria-hidden="true" />}
    </div>
  );
}

export function MediaDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDivElement>(null);
  useModalDialog(dialog, onClose);
  return (
    <Layer modal>
      <div className="ui-scrim fixed inset-0 z-50 flex items-center justify-center p-3 md:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <div ref={dialog} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
          className="flex max-h-full w-full max-w-[650px] flex-col overflow-hidden rounded-2xl bg-panel text-ink shadow-(--shadow-float) outline-none">
          <div className="flex items-center justify-between gap-4 border-b border-hairline px-5 py-3">
            <h2 className="min-w-0 truncate text-base font-semibold">{title}</h2>
            <button type="button" aria-label={t("common.close")} className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-secondary hover:bg-inset focus-visible:outline-2 focus-visible:outline-focus" onClick={onClose}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto">{children}</div>
        </div>
      </div>
    </Layer>
  );
}
