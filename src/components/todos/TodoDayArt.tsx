import { useId } from "react";
import { TuanziMascot } from "@/components/tuanzi/TuanziMascot";
import { mascotStyle } from "@/components/tuanzi/mascots";
import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import type { Period } from "./todo-list";

const gold = mascotStyle(TUANZI_PRESETS.sun);
const sky = mascotStyle(TUANZI_PRESETS.weather);
const peach = mascotStyle(TUANZI_PRESETS.bunny);
const sunset = mascotStyle(TUANZI_PRESETS.painter);
const star = "M0 -5 Q.6 -.6 4.5 0 Q.6 .6 0 5 Q-.6 .6 -4.5 0 Q-.6 -.6 0 -5Z";

function Rays({ count = 10, radius = 17 }: { count?: number; radius?: number }) {
  return <g stroke={gold.shade} strokeWidth="2.8" strokeLinecap="round">
    {Array.from({ length: count }, (_, i) =>
      <path key={i} d={`M0 -${radius}v-3`} transform={`rotate(${i * 360 / count})`} />)}
  </g>;
}

export function TodoDayArt({ period }: { period: Period }) {
  const id = useId();
  const light = `url(#${id})`;
  return <svg className="todo-period-marker" aria-hidden="true" viewBox="0 0 48 48">
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
        <stop stopColor={gold.accent} />
        <stop offset="1" stopColor={gold.shade} />
      </linearGradient>
    </defs>
    {period === "allDay" && <>
      <g transform="translate(33 15) rotate(8)">
        <Rays count={8} radius={9} />
        <circle r="7.5" fill={light} />
      </g>
      <g transform="translate(2 7)">
        <TuanziMascot variant={TUANZI_PRESETS.weather} size={38} animated={false} />
      </g>
    </>}
    {period === "morning" && <>
      <g transform="translate(24 25)">
        <Rays radius={18} />
      </g>
      <g transform="translate(7 6)">
        <TuanziMascot variant={TUANZI_PRESETS.sun} size={34} animated={false} />
      </g>
      <path fill="var(--color-app)" d="M2 31h44v17H2z" />
      <path fill={sky.accent} d="M6 34a4 4 0 0 1 .7-8 6.4 6.4 0 0 1 11.9 1.2A3.4 3.4 0 0 1 20 34Z" />
      <path fill={sky.accent} d="M17 34a3 3 0 0 1 3-3h8a5 5 0 0 1 5-3 5.6 5.6 0 0 1 10 1.5A2.3 2.3 0 0 1 43 34Z" />
      <path stroke={sky.body} opacity=".65" strokeWidth="2.5" strokeLinecap="round" d="M13 38h15m5 0h2" />
    </>}
    {period === "noon" && <>
      <g transform="translate(24 24) rotate(12)"><Rays /></g>
      <g transform="translate(7 7)"><TuanziMascot variant="mix-yellow-mochi-shades-fur" size={34} animated={false} /></g>
    </>}
    {period === "afternoon" && <>
      <g transform="translate(7 4)">
        <TuanziMascot variant="mix-orange-mochi-plain-fur" size={34} mood="happy" animated={false} />
      </g>
      <path fill="var(--color-app)" d="M2 30h44v15H2z" />
      <path fill={peach.accent} d="M4 31Q8 21 17 28Q24 33 32 26T45 31Z" />
      <g fill="none" strokeWidth="2.75" strokeLinecap="round">
        <path stroke={sunset.shade} d="M4 31h40" />
        <path stroke={sunset.body} d="M11 36h20m5 0h1m-19 5h10" />
      </g>
    </>}
    {period === "evening" && <>
      <path fill={light} d="M24 4A16 16 0 1 0 44 24C31 29 19 17 24 4" />
      <path d={star} transform="translate(35 11)" fill={gold.body} />
      <path d={star} transform="translate(8 9) scale(.65)" fill={gold.shade} />
      <g transform="translate(1 15)">
        <TuanziMascot variant="mix-purple-cloud-plain-fur" size={32} mood="sleep" animated={false} />
      </g>
    </>}
  </svg>;
}
