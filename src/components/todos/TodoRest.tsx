import { useId } from "react";
import { TuanziMascot } from "@/components/tuanzi/TuanziMascot";
import { mascotStyle } from "@/components/tuanzi/mascots";
import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";

const sky = mascotStyle(TUANZI_PRESETS.travel);
const gold = mascotStyle(TUANZI_PRESETS.sun);
const sunset = mascotStyle(TUANZI_PRESETS.painter);

export function TodoRest({ label }: { label: string }) {
  const id = useId();
  return <div className="todo-rest" role="status">
    <span className="sr-only">{label}</span>
    <svg viewBox="0 0 256 148" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={id + "cloud"} x1="0" x2=".2" y1="0" y2="1">
          <stop stopColor="var(--color-raised)" />
          <stop offset=".68" stopColor={sky.accent} stopOpacity=".3" />
          <stop offset="1" stopColor={sky.body} stopOpacity=".45" />
        </linearGradient>
        <linearGradient id={id + "silk"} x1=".38" x2=".55" y1=".35" y2="1">
          <stop stopColor={gold.accent} />
          <stop offset=".68" stopColor={gold.body} />
          <stop offset="1" stopColor={sunset.body} />
        </linearGradient>
        <g id={id + "puff"}>
          <path d="M14 37C-3 37-3 15 12 15 17-4 40-4 47 11 55 9 61 15 61 21 73 24 70 37 59 37Z"
            fill={`url(#${id}cloud)`} stroke={sky.accent} strokeOpacity=".45" />
          <path d="M17 15Q20 6 29 6" stroke="var(--color-raised)" strokeWidth="3" strokeLinecap="round" />
        </g>
        <path id={id + "spark"} fill={gold.shade} d="M0-7Q1-1 6 0 1 1 0 7-1 1-6 0-1-1 0-7Z" />
      </defs>
      <ellipse cx="127" cy="133" rx="43" ry="3.5" fill="currentColor" opacity=".055" />
      <use href={`#${id}puff`} transform="translate(6 31) scale(.92)" />
      <use href={`#${id}puff`} transform="translate(188 16) scale(.9)" />
      <g stroke={sunset.body} strokeWidth="1.6" strokeLinecap="round">
        <path d="M46 57 73 76M46 57 63 85M46 57 67 80M210 42 176 68M210 42 188 78M210 42 182 74" />
      </g>
      <g className="todo-hammock">
        <path d="M62 82 72 74Q130 101 177 66L189 75Q134 142 62 82" fill={sunset.shade} />
        <g transform="translate(79 17) rotate(-16 46 46)">
          <TuanziMascot variant={TUANZI_PRESETS.travel} mood="sleep" size={92} animated={false} trackPointer={false} />
        </g>
        <path d="M62 82Q129 111 189 75C167 126 90 132 62 82Z" fill={`url(#${id}silk)`} />
        <path d="M68 87Q128 117 182 82M85 103Q128 121 167 99" stroke={gold.accent} strokeWidth="3" strokeLinecap="round" />
        <path d="m60 85 14-12m101-9 16 13" stroke={sunset.shade} strokeWidth="4" strokeLinecap="round" />
      </g>
      <g className="todo-dream">
        <use href={`#${id}spark`} transform="translate(73 25) scale(.8)" />
        <use href={`#${id}spark`} transform="translate(202 99)" />
        <use href={`#${id}spark`} transform="translate(218 86) scale(.5)" />
        <path d="m146 28 6 1-7 5 6 1m10-21 9-2-7 11 10-2" stroke={sky.body} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      </g>
    </svg>
  </div>;
}
