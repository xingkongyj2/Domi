import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import type { Surface } from "../../shared/wire";
import { t } from "@/lib/i18n";
import { listenLiveFrames } from "@/lib/live-events";
import { api } from "@/state/store";
import { useStoreSelector } from "@/state/store-select";
import { CloudDesktopIcon, HandoffTakeOverIcon, LocalMacIcon } from "./PlaceIcons";

/** What the card shows of the place while it waits: the live page, the newest frame, or that it is connecting. */
export type PreviewPhase = "connecting" | "frame" | "none";

function aspectFromSize(width: number, height: number): string | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  const ratio = width / height;
  if (ratio < 0.5 || ratio > 2.5) return `${Math.min(2.5, Math.max(0.5, ratio))} / 1`;
  return `${width} / ${height}`;
}

export function HandoffPreview({ botId, threadId, place, label, onOpen, disabled = false, still }: {
  botId: string;
  threadId: string;
  place: Surface;
  /** The button's name for screen readers: what pressing it does. */
  label: string;
  onOpen: () => void;
  disabled?: boolean;
  /** A fixed picture instead of a live one (previews of the card itself). */
  still?: string | null;
}) {
  const [phase, setPhase] = useState<PreviewPhase>(still !== undefined ? (still ? "frame" : "none") : "connecting");
  const [frame, setFrame] = useState<string | null>(still ?? null);
  const [aspect, setAspect] = useState<string | null>(null);
  const updateAspect = (width: number, height: number) => {
    const next = aspectFromSize(width, height);
    if (next) setAspect(next);
  };
  const seen = useStoreSelector((state) => {
    const row = state.bots.find((bot) => bot.id === botId)?.messages.findLast((one) => one.kind === "screen" && one.png);
    return row?.png ? `data:${row.mime ?? "image/png"};base64,${row.png}` : null;
  });
  useEffect(() => {
    if (still !== undefined || !seen) return;
    setFrame((now) => now ?? seen);
    setPhase((now) => (now === "connecting" || now === "none" ? "frame" : now));
  }, [still, seen]);
  useEffect(() => {
    if (still !== undefined || place !== "cloud") return;
    const controller = new AbortController();
    api(`/api/bots/${encodeURIComponent(botId)}/computer/screenshot?threadId=${encodeURIComponent(threadId)}`, { method: "POST", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]) })
      .then(({ png, format }: { png?: unknown; format?: unknown }) => {
        if (typeof png !== "string" || !png) return;
        setFrame(`data:${format === "jpeg" ? "image/jpeg" : "image/png"};base64,${png}`);
        setPhase("frame");
      }, () => undefined);
    return () => controller.abort();
  }, [still, place, botId, threadId]);

  useEffect(() => {
    if (still !== undefined) return;
    const stop = listenLiveFrames({ screens: true, onFrame: (next) => {
      if (next.kind !== "screen" || next.botId !== botId || next.threadId !== threadId) return;
      setFrame(`data:${next.mime ?? "image/png"};base64,${next.png}`);
      setPhase("frame");
    } });
    const settle = setTimeout(() => setPhase((now) => (now === "connecting" ? "none" : now)), 8_000);
    return () => { stop(); clearTimeout(settle); };
  }, [still, place, botId, threadId]);

  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={disabled}
      aria-label={label}
      data-preview-phase={phase}
      style={{ aspectRatio: aspect ?? "16 / 9" }}
      className="group relative block w-full overflow-hidden border-y border-ink/[0.06] bg-ink/[0.035] text-ink-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus disabled:cursor-wait"
    >
      {frame && (
        <img
          src={frame}
          alt=""
          onLoad={(event) => updateAspect(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
          className="absolute inset-0 h-full w-full object-contain"
        />
      )}
      {(phase === "connecting" || phase === "none") && !frame && (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[13px] text-ink-secondary transition-opacity duration-[120ms] group-hover:opacity-0 group-focus-within:opacity-0 touch:opacity-0 motion-reduce:transition-none">
          {phase === "connecting"
            ? <><Loader2 size={18} aria-hidden="true" className="motion-safe:animate-spin" />{t("handoff.connecting")}</>
            : <>{place === "cloud" ? <CloudDesktopIcon size={22} /> : <LocalMacIcon size={22} />}{t("handoff.noPicture")}</>}
        </span>
      )}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-[opacity,background-color] duration-[120ms] ease-out group-hover:bg-ink/10 group-hover:opacity-100 group-focus-within:bg-ink/10 group-focus-within:opacity-100 touch:opacity-100 motion-reduce:transition-none">
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-black/75 px-3 text-[13px] font-medium text-white shadow-sm">
          <HandoffTakeOverIcon size={15} />{t("handoff.takeOver")}
        </span>
      </span>
    </button>
  );
}
