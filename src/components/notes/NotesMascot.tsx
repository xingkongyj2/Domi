import { useId } from "react";
import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import mochi from "../onboarding/art/mochi.webp";
import { TuanziMascot } from "../tuanzi/TuanziMascot";

export function NotesMascot() {
  const id = useId();
  const shadow = `url(#${id}-shadow)`;
  return (
    <svg className="notes-mascot" viewBox="0 0 180 116" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`${id}-peek`}><rect width="180" height="98" /></clipPath>
        <radialGradient id={`${id}-shadow`}>
          <stop stopColor="#6b3610" stopOpacity=".24" />
          <stop offset="1" stopColor="#935a21" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-edge`}>
          <stop stopColor="currentColor" stopOpacity="0" />
          <stop offset=".23" stopColor="currentColor" stopOpacity=".23" />
          <stop offset=".77" stopColor="currentColor" stopOpacity=".23" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id}-peek)`}>
        <ellipse cx="90" cy="99" rx="88" ry="9" fill={shadow} opacity=".45" />
        <g transform="translate(24 -1) rotate(-16 66 66)">
          <TuanziMascot variant={TUANZI_PRESETS.sun} size={132} animated={false} trackPointer={false} />
        </g>
        <ellipse cx="90" cy="100" rx="60" ry="12" fill={shadow} />
      </g>
      <rect y="97.5" width="180" height="1" fill={`url(#${id}-edge)`} />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${90 + side * 30} ${96 - side * 1.5})`}>
          <ellipse cy="9" rx="18" ry="5" fill={shadow} />
          <image href={mochi} x="-18" y="-18" width="36" height="36" transform={`rotate(${side * 14})`} />
        </g>
      ))}
    </svg>
  );
}
