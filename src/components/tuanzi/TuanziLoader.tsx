import {t} from "@/lib/i18n";
import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import { TuanziMascot } from "./TuanziMascot";
export function TuanziLoader({ size = "md", label }: { size?: "sm" | "md" | "lg"; label?: string }) {
  const px = size === "sm" ? 48 : size === "lg" ? 72 : 60;
  return (
    <div
      className="flex flex-col items-center justify-center gap-2.5 select-none"
      role="status"
      aria-label={label || t("tuanzi.loading")}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 88 88"
        fill="none"
        className="overflow-visible"
        aria-hidden="true"
        focusable="false"
      >
        <circle className="tuanzi-loader-halo" cx="44" cy="46" r="30" fill="currentColor" opacity="0.06" />
        <ellipse className="tuanzi-loader-shadow" cx="44" cy="74" rx="16.5" ry="3.2" fill="currentColor" />
        <path
          className="tuanzi-loader-spark"
          d="M68 24 L69.3 27.2 L72.5 28.5 L69.3 29.8 L68 33 L66.7 29.8 L63.5 28.5 L66.7 27.2 Z"
          fill="#6265DC"
        />
        <circle className="tuanzi-loader-dot-accent" cx="20" cy="30" r="2.2" fill="#22B573" />

        <g className="tuanzi-loader-hop">
          <g transform="translate(14 20)"><TuanziMascot size={60} variant={TUANZI_PRESETS.sun} trackPointer={false} animated={false} mood="happy" /></g>
        </g>
      </svg>

      {label ? (
        <div className="flex items-center gap-1.5 text-[13px] text-ink-secondary">
          <span>{label}</span>
          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
            <i className="tuanzi-wave-dot tuanzi-dot-a" />
            <i className="tuanzi-wave-dot tuanzi-dot-b" />
            <i className="tuanzi-wave-dot tuanzi-dot-c" />
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <i className="tuanzi-wave-dot tuanzi-dot-a" />
          <i className="tuanzi-wave-dot tuanzi-dot-b" />
          <i className="tuanzi-wave-dot tuanzi-dot-c" />
        </div>
      )}
    </div>
  );
}
