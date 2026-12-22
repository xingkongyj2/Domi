import type { MausColor } from "../../../shared/wire";
import { lookForColor, TUANZI_PRESETS, tuanziLook, type TuanziLook } from "../../../shared/tuanzi-bodies";
import { pigments } from "./artwork";

export const MASCOT_KEYS = Object.values(TUANZI_PRESETS);

function appearance(look: TuanziLook, custom?: string | null) {
  const colors = pigments[look.color];
  return {
    ...look,
    body: custom ?? "#" + colors[2],
    shade: "#" + colors[3],
    accent: "#" + colors[1],
    blush: "#" + colors[5],
  };
}

export function mascotStyle(key?: string | null) {
  return appearance(tuanziLook(key));
}

export function tuanziStyleForColor(color: MausColor, custom?: string | null, body?: string) {
  return appearance(lookForColor(color, body), custom);
}
