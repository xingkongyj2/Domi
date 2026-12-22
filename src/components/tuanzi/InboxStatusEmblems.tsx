import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import { TuanziMascot } from "./TuanziMascot";
export type InboxEmblemKind = "waiting" | "working" | "finished";

const HALO_COLORS: Record<InboxEmblemKind, string> = {
  waiting: "var(--identity-orange)",
  working: "var(--identity-green)",
  finished: "var(--identity-blue)",
};

export function InboxStatusEmblem({
  kind,
  count = 0,
  active = false,
  size = 46,
}: {
  kind: InboxEmblemKind;
  count?: number;
  active?: boolean;
  size?: number;
}) {
  const accent = HALO_COLORS[kind];
  const haloOpacity = active ? 0.2 : count > 0 ? 0.14 : 0.09;
  const muted = count === 0 && !active;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      data-inbox-emblem={kind}
      className="shrink-0 overflow-visible select-none"
      aria-hidden="true"
      focusable="false"
    >
      {kind === "waiting" && (
        <g>
          <ellipse cx="22" cy="27" rx="18" ry="13.5" transform="rotate(-16 22 27)" fill={accent} opacity={haloOpacity} />
          <ellipse cx="19" cy="40.5" rx="11" ry="2" fill="currentColor" opacity="0.08" />

          <g transform="translate(1 8)"><TuanziMascot size={35} variant={TUANZI_PRESETS.sun} trackPointer={false} animated={false} state="curious" /></g>

          <g transform="rotate(9 35.5 30.5)">
            <rect
              x="27"
              y="21"
              width="16"
              height="18.5"
              rx="4.2"
              fill="var(--color-card, #ffffff)"
              stroke="color-mix(in srgb, var(--color-ink, #141417) 14%, transparent)"
              strokeWidth="1.3"
            />
            <rect x="30" y="25.2" width="7.2" height="2.4" rx="1.2" fill={accent} opacity={muted ? 0.65 : 0.92} />
            <rect x="30" y="30" width="10" height="2" rx="1" fill="currentColor" opacity="0.14" />
            <rect x="30" y="34" width="7.8" height="2" rx="1" fill="currentColor" opacity="0.1" />
          </g>
          <circle
            cx="40.8"
            cy="20.4"
            r="3.2"
            fill={accent}
            stroke="var(--color-menu, #ffffff)"
            strokeWidth="1.6"
            className={count > 0 ? "tuanzi-run-pulse" : undefined}
            opacity={muted ? 0.55 : 1}
          />
        </g>
      )}

      {kind === "working" && (
        <g>
          <ellipse cx="23" cy="27" rx="18" ry="13.5" transform="rotate(-10 23 27)" fill={accent} opacity={haloOpacity} />
          <path d="M8.5 31.5 C7.8 20.5 15 11.5 27.5 10.5" stroke={accent} strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2.5 3.2" opacity={muted ? 0.32 : 0.55} />
          <ellipse cx="22.5" cy="40.5" rx="11.5" ry="2" fill="currentColor" opacity="0.08" />

          <g transform="translate(4 5)"><TuanziMascot size={37} variant={TUANZI_PRESETS.travel} trackPointer={false} animated={count > 0} state="working" /></g>

          <path
            className={count > 0 ? "tuanzi-loader-spark" : undefined}
            d="M38.5 8.5 L39.8 12.1 L43.4 13.4 L39.8 14.7 L38.5 18.3 L37.2 14.7 L33.6 13.4 L37.2 12.1 Z"
            fill={accent}
            opacity={muted ? 0.5 : 0.95}
          />
          <circle cx="40.5" cy="23" r="1.8" fill={accent} opacity={muted ? 0.28 : 0.55} />
        </g>
      )}

      {kind === "finished" && (
        <g>
          <ellipse cx="22.5" cy="27" rx="18" ry="13.5" transform="rotate(12 22.5 27)" fill={accent} opacity={haloOpacity} />
          <ellipse cx="19.5" cy="40.5" rx="11.2" ry="2" fill="currentColor" opacity="0.08" />

          <g transform="translate(2 7)"><TuanziMascot size={35} variant={TUANZI_PRESETS.habits} trackPointer={false} animated={false} mood="happy" /></g>

          <g>
            <circle
              cx="35.6"
              cy="32.6"
              r="7.1"
              fill={accent}
              stroke="var(--color-menu, #ffffff)"
              strokeWidth="1.8"
              opacity={muted ? 0.65 : 1}
            />
            <path
              d="M32.6 32.6 L34.7 34.7 L38.8 30.6"
              stroke="#FFFFFF"
              strokeWidth="1.95"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>
      )}
    </svg>
  );
}
