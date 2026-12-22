import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import { TuanziMascot } from "./TuanziMascot";
import { useId } from "react";

export type TuanziEmptyKind = "recipes" | "files" | "data" | "logic" | "outputs" | "memory" | "mapping";

export function TuanziEmptyScene({ kind, size = "md" }: { kind: TuanziEmptyKind; size?: "sm" | "md" }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const sheetClipId = `tz-empty-sheet-${uid}`;

  if (kind === "data") {
    return (
      <svg className={size === "sm" ? "h-[84px] w-[106px] overflow-visible select-none" : "h-[92px] w-[116px] overflow-visible select-none"} viewBox="0 0 120 96" fill="none" aria-hidden="true" focusable="false">
        <defs>
          <clipPath id={sheetClipId}>
            <rect x="18" y="23" width="84" height="58" rx="10" />
          </clipPath>
        </defs>
        <ellipse cx="60" cy="86.5" rx="37" ry="3.5" fill="#18181B" opacity="0.08" />
        <rect x="18" y="23" width="84" height="58" rx="10" fill="#FFFFFF" stroke="#E2E0D9" strokeWidth="1.6" />
        <g clipPath={`url(#${sheetClipId})`}>
          <rect x="18" y="23" width="84" height="15" fill="#F2F3FD" />
          <rect x="25" y="28.7" width="14" height="3.6" rx="1.8" fill="#6265DC" opacity="0.85" />
          <rect x="52" y="28.7" width="16" height="3.6" rx="1.8" fill="#A9AEF6" />
          <rect x="80" y="28.7" width="13" height="3.6" rx="1.8" fill="#C5C8FA" />
          <path d="M18 38 H102 M18 52 H102 M18 66 H102 M46 38 V81 M74 38 V81" stroke="#EEECE6" strokeWidth="1.3" />
        </g>
        <g transform="translate(35 35)"><TuanziMascot size={50} variant={TUANZI_PRESETS.sheets} trackPointer={false} animated={false} mood="sleep" /></g>
        <path d="M84.5 41.5 H90 L84.5 47 H90" stroke="#969BF2" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M93 29 H100.5 L93 36.5 H100.5" stroke="#6265DC" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  return (
    <svg className={size === "sm" ? "h-[92px] w-[124px] overflow-visible select-none" : "h-[108px] w-[144px] overflow-visible select-none"} viewBox="0 0 144 108" fill="none" aria-hidden="true" focusable="false">
      {kind === "logic" && (
        <g>
          <ellipse cx="72" cy="60" rx="54" ry="34" fill="#F4F3EE" />
          <circle cx="23" cy="33" r="2.4" fill="#DCDAF8" />
          <circle cx="122" cy="76" r="2.6" fill="#E6E4DC" />
          <circle cx="117" cy="24" r="2" fill="#C5C8FA" />
          <g className="tuanzi-charm-1">
            <rect x="86" y="18" width="42" height="50" rx="9.5" fill="#FFFFFF" stroke="#E2E0D9" strokeWidth="1.5" />
            <rect x="94" y="27" width="18" height="3.8" rx="1.9" fill="#6265DC" opacity="0.88" />
            <rect x="94" y="35.5" width="26" height="3" rx="1.5" fill="#ECEAE3" />
            <rect x="94" y="42.5" width="21" height="3" rx="1.5" fill="#ECEAE3" />
            <rect x="94" y="50.5" width="26" height="9" rx="4" fill="#F6F7FE" stroke="#B8BCF5" strokeWidth="1.2" strokeDasharray="3 2.5" />
          </g>
          <ellipse cx="58" cy="95.5" rx="24" ry="3.6" fill="#18181B" opacity="0.08" />
          <g transform="translate(27 35)"><TuanziMascot size={62} variant={TUANZI_PRESETS.apps} trackPointer={false} animated={false} /></g>
        </g>
      )}
      {kind === "recipes" && (
        <g>
          <ellipse cx="72" cy="58" rx="54" ry="34" fill="#F4F3EE" />
          <circle cx="25" cy="24" r="2.4" fill="#DCDAF8" />
          <circle cx="121" cy="76" r="2.8" fill="#E6E4DC" />
          <circle cx="124" cy="24" r="2" fill="#C5C8FA" />
          <path d="M55 44 C67 44 71 32 85 32" stroke="#969BF2" strokeWidth="2.3" strokeLinecap="round" strokeDasharray="4.5 4.5" />
          <rect x="16" y="30" width="39" height="28" rx="8.5" fill="#FFFFFF" stroke="#E3E1DA" strokeWidth="1.5" />
          <circle cx="25.5" cy="39.5" r="3.1" fill="#6265DC" />
          <rect x="32" y="37.5" width="15.5" height="3.6" rx="1.8" fill="#D4D6FA" />
          <rect x="23" y="47.5" width="24" height="3.3" rx="1.65" fill="#ECEAE3" />
          <rect x="86" y="18" width="39" height="28" rx="8.5" fill="#F6F7FE" stroke="#969BF2" strokeWidth="1.6" strokeDasharray="4.5 3.5" />
          <path d="M105.5 27.2 v9.6 M100.7 32 h9.6" stroke="#6265DC" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="71" cy="96" rx="23" ry="3.6" fill="#18181B" opacity="0.08" />
          <g transform="translate(42 36)"><TuanziMascot size={60} variant={TUANZI_PRESETS.travel} trackPointer={false} animated={false} /></g>
        </g>
      )}
      {kind === "files" && (
        <g>
          <path d="M93 29 C99 23.5 106 22 111 18.5" stroke="#C5C8FA" strokeWidth="1.7" strokeLinecap="round" strokeDasharray="3 3" />
          <path d="M108 14.5 L125 8.5 L117.5 23.5 L114.2 18 L108 14.5 Z" fill="#6265DC" />
          <path d="M125 8.5 L114.2 18 L113.4 23 L117.5 20" fill="#969BF2" />
          <circle cx="24" cy="26" r="2.4" fill="#E6E4DC" />
          <circle cx="122" cy="43" r="2.2" fill="#DCDAF8" />
          <ellipse cx="71" cy="96" rx="40" ry="3.8" fill="#18181B" opacity="0.08" />
          <path d="M28 34 A7.5 7.5 0 0 1 35.5 26.5 H53.5 A7 7 0 0 1 58.8 29 L62.5 33 H105.5 A7.5 7.5 0 0 1 113 40.5 V84 A9 9 0 0 1 104 93 H37 A9 9 0 0 1 28 84 Z" fill="#C5C8FA" />
          <rect x="33" y="38" width="75" height="40" rx="7" fill="#8C91EC" />
          <g transform="translate(41 13)"><TuanziMascot size={60} variant={TUANZI_PRESETS.sun} trackPointer={false} animated={false} /></g>
          <path d="M24 59 A7.5 7.5 0 0 1 31.5 52 H110.5 A7.5 7.5 0 0 1 118 59 L114 85.5 A9 9 0 0 1 105.1 93.5 H36.9 A9 9 0 0 1 28 85.5 Z" fill="#FFFFFF" stroke="#DFDDD6" strokeWidth="1.6" />
          <rect x="38" y="67.5" width="21" height="3.6" rx="1.8" fill="#E3E5FC" />
          <rect x="38" y="75" width="13" height="3.3" rx="1.65" fill="#F0EFEA" />
          <circle cx="101" cy="76.5" r="4" fill="#F4F3EE" />
          <circle cx="101" cy="76.5" r="1.8" fill="#969BF2" />
        </g>
      )}
      {kind === "outputs" && (
        <g>
          <ellipse cx="72" cy="60" rx="54" ry="34" fill="#F4F3EE" />
          <circle cx="24" cy="42" r="2.4" fill="#E6E4DC" />
          <path className="tuanzi-loader-spark" d="M111 26 L112.8 30.8 L117.6 32.6 L112.8 34.4 L111 39.2 L109.2 34.4 L104.4 32.6 L109.2 30.8 Z" fill="#6265DC" />
          <path className="tuanzi-loader-dot-accent" d="M126 39 L127.1 41.8 L129.9 42.9 L127.1 44 L126 46.8 L124.9 44 L122.1 42.9 L124.9 41.8 Z" fill="#969BF2" />
          <ellipse cx="56" cy="95.5" rx="23" ry="3.6" fill="#18181B" opacity="0.08" />
          <g transform="translate(27 37)"><TuanziMascot size={59} variant={TUANZI_PRESETS.slides} trackPointer={false} animated={false} /></g>
        </g>
      )}
      {kind === "memory" && (
        <g>
          <ellipse cx="72" cy="59" rx="52" ry="33" fill="#F4F3EE" />
          <circle cx="24" cy="36" r="2.3" fill="#DCDAF8" />
          <circle cx="122" cy="73" r="2.4" fill="#E6E4DC" />
          <g className="tuanzi-charm-1">
            <path d="M86 22 A7 7 0 0 1 93 15 H119 A7 7 0 0 1 126 22 V44 L117 53 H93 A7 7 0 0 1 86 46 Z" fill="#FFFFFF" stroke="#E2E0D9" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M117 53 V46.5 A2.5 2.5 0 0 1 119.5 44 H126 Z" fill="#E6E7FC" stroke="#C5C8FA" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x="93" y="24" width="16" height="3.2" rx="1.6" fill="#6265DC" opacity="0.85" />
            <rect x="93" y="31.5" width="24" height="2.8" rx="1.4" fill="#ECEAE3" />
            <rect x="93" y="38" width="18" height="2.8" rx="1.4" fill="#ECEAE3" />
          </g>
          <path className="tuanzi-loader-spark" d="M36 27 L37.7 31.6 L42.3 33.3 L37.7 35 L36 39.6 L34.3 35 L29.7 33.3 L34.3 31.6 Z" fill="#6265DC" />
          <path className="tuanzi-loader-dot-accent" d="M78 21 L79 23.8 L81.8 24.8 L79 25.8 L78 28.6 L77 25.8 L74.2 24.8 L77 23.8 Z" fill="#969BF2" />
          <ellipse cx="60" cy="95.5" rx="23" ry="3.5" fill="#18181B" opacity="0.08" />
          <g transform="translate(28 33)"><TuanziMascot size={64} variant={TUANZI_PRESETS.writing} trackPointer={false} animated={false} /></g>
        </g>
      )}
      {kind === "mapping" && (
        <g>
          <ellipse cx="72" cy="59" rx="54" ry="33" fill="#F4F3EE" />
          <circle cx="23" cy="70" r="2.2" fill="#E6E4DC" />
          <circle cx="122" cy="24" r="2.2" fill="#DCDAF8" />
          <path d="M54 31 H90" stroke="#969BF2" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="4 4" />
          <path d="M85.5 27.2 L89.8 31 L85.5 34.8" stroke="#6265DC" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <g className="tuanzi-charm-1">
            <rect x="16" y="20" width="38" height="22" rx="7.5" fill="#FFFFFF" stroke="#E2E0D9" strokeWidth="1.5" />
            <rect x="23" y="28.5" width="24" height="5" rx="2.5" fill="#6265DC" opacity="0.88" />
          </g>
          <g className="tuanzi-charm-2">
            <rect x="90" y="20" width="38" height="22" rx="7.5" fill="#F6F7FE" stroke="#969BF2" strokeWidth="1.5" strokeDasharray="3.5 3" />
            <rect x="97" y="28.5" width="24" height="5" rx="2.5" fill="#C5C8FA" />
          </g>
          <ellipse cx="72" cy="96" rx="23" ry="3.5" fill="#18181B" opacity="0.08" />
          <g transform="translate(43 35)"><TuanziMascot size={60} variant={TUANZI_PRESETS.notes} trackPointer={false} animated={false} /></g>
        </g>
      )}
    </svg>
  );
}
