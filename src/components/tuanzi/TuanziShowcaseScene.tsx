import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import { TuanziMascot } from "./TuanziMascot";
import { useId } from "react";

export function TuanziShowcaseScene({ className }: { className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const fadeId = `tz-closing-fade-${uid}`;
  const deskId = `tz-closing-desk-${uid}`;

  return (
    <svg
      viewBox="0 0 1120 290"
      fill="none"
      className={["h-auto w-full select-none overflow-visible", className ?? ""].filter(Boolean).join(" ")}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={fadeId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="15%" stopColor="#EFECE6" stopOpacity="0.65" />
          <stop offset="85%" stopColor="#EFECE6" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={deskId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#F7F6F3" />
        </linearGradient>
      </defs>

      <ellipse cx="560" cy="252" rx="460" ry="18" fill={`url(#${fadeId})`} />
      <path d="M190 156 C270 72 410 62 510 116" stroke="#C5C8F5" strokeWidth="2" strokeLinecap="round" strokeDasharray="5 6" />
      <path d="M612 114 C710 56 842 68 928 152" stroke="#A7E3C6" strokeWidth="2" strokeLinecap="round" strokeDasharray="5 6" />

      <g className="tuanzi-charm-1">
        <g transform="translate(230 56) rotate(-7)">
          <rect width="74" height="52" rx="12" fill="#FFFFFF" stroke="#E4E2DC" strokeWidth="1.4" />
          <rect x="12" y="13" width="22" height="6" rx="3" fill="#E8E6E0" />
          <rect x="39" y="13" width="23" height="6" rx="3" fill="#DCF5E8" />
          <rect x="12" y="25" width="50" height="5" rx="2.5" fill="#F1EFEA" />
          <rect x="12" y="35" width="34" height="5" rx="2.5" fill="#ECEBFA" />
        </g>
      </g>
      <g className="tuanzi-charm-2">
        <g transform="translate(808 50) rotate(6)">
          <rect width="84" height="54" rx="12" fill="#FFFFFF" stroke="#E4E2DC" strokeWidth="1.4" />
          <circle cx="24" cy="27" r="11" fill="#EBF9F2" />
          <path d="M19.5 27 L22.8 30.3 L29 24" stroke="#22B573" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="42" y="19" width="30" height="5.5" rx="2.75" fill="#18181B" opacity="0.7" />
          <rect x="42" y="29" width="22" height="4.5" rx="2.25" fill="#D4D1CA" />
        </g>
      </g>

      <path className="tuanzi-loader-spark" d="M402 52 L404.5 58.5 L411 61 L404.5 63.5 L402 70 L399.5 63.5 L393 61 L399.5 58.5 Z" fill="#6265DC" />
      <path className="tuanzi-loader-dot-accent" d="M726 48 L728 53 L733 55 L728 57 L726 62 L724 57 L719 55 L724 53 Z" fill="#FF7A1A" />
      <circle cx="348" cy="108" r="4" fill="#22B573" opacity="0.5" />
      <circle cx="776" cy="116" r="3.5" fill="#6265DC" opacity="0.45" />

      <g transform="translate(362 128)">
        <rect x="0" y="0" width="396" height="122" rx="22" fill={`url(#${deskId})`} stroke="#E3E1DA" strokeWidth="1.6" />
        <path d="M0 22 A22 22 0 0 1 22 0 H374 A22 22 0 0 1 396 22 V32 H0 Z" fill="#F4F3EE" />
        <circle cx="22" cy="16" r="3.6" fill="#D5D2CB" />
        <circle cx="35" cy="16" r="3.6" fill="#D5D2CB" />
        <circle cx="48" cy="16" r="3.6" fill="#D5D2CB" />
        <rect x="150" y="12" width="96" height="8" rx="4" fill="#E3E1DA" />
        <rect x="24" y="48" width="76" height="14" rx="5" fill="#EFECE6" />
        <rect x="110" y="48" width="94" height="14" rx="5" fill="#EFECE6" />
        <rect x="214" y="48" width="74" height="14" rx="5" fill="#ECEBFA" />
        <rect x="298" y="48" width="74" height="14" rx="5" fill="#DCF5E8" />
        <rect x="24" y="70" width="76" height="12" rx="4" fill="#F5F4F0" />
        <rect x="110" y="70" width="94" height="12" rx="4" fill="#F5F4F0" />
        <rect x="214" y="70" width="74" height="12" rx="4" fill="#F4F3FD" />
        <rect x="298" y="70" width="74" height="12" rx="4" fill="#EDFBF4" />
        <rect x="24" y="90" width="76" height="12" rx="4" fill="#F5F4F0" />
        <rect x="110" y="90" width="94" height="12" rx="4" fill="#F5F4F0" />
        <rect x="214" y="90" width="74" height="12" rx="4" fill="#F4F3FD" />
        <rect x="298" y="90" width="74" height="12" rx="4" fill="#DCF5E8" />
        <path d="M298 109 H372" stroke="#FF7A1A" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M306 113.5 H368" stroke="#FF7A1A" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
      </g>

      <g transform="translate(146 145)"><TuanziMascot size={108} variant={TUANZI_PRESETS.sheets} trackPointer={false} animated={false} /></g>
      <g transform="translate(268 135)"><TuanziMascot size={114} variant={TUANZI_PRESETS.travel} trackPointer={false} animated={false} /></g>
      <g transform="translate(497 29)"><TuanziMascot size={126} variant={TUANZI_PRESETS.sun} trackPointer={false} animated={false} /></g>
      <g transform="translate(761 140)"><TuanziMascot size={109} variant={TUANZI_PRESETS.writing} trackPointer={false} animated={false} /></g>
      <g transform="translate(885 153)"><TuanziMascot size={102} variant={TUANZI_PRESETS.cinema} trackPointer={false} animated={false} /></g>
    </svg>
  );
}
