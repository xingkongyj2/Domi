import { displayedTuanzi, freshTuanzi, tuanziBodyId, tuanziLook, type TuanziBodyId } from "../shared/tuanzi-bodies.ts";
import { MAUS_COLOR_NAMES, type MausColor } from "../shared/wire.ts";

export const STARTER_COLORS: readonly MausColor[] = MAUS_COLOR_NAMES.filter((color) => color !== "silver" && color !== "chrome");
const ROTATION: readonly MausColor[] = ["green", "blue", "red", "orange", "purple", "cyan", "pink", "yellow", "teal", "coral"];

/** The colour of the bot made `index`-th when nothing else picks one. */
export const rotationColor = (index: number): MausColor => ROTATION[index % ROTATION.length]!;

export function freshLook(
  bots: ReadonlyArray<{ color: MausColor; mascotBody?: string | null }>,
  random: () => number = Math.random,
): { color: MausColor; mascotBody: TuanziBodyId } {
  const key = freshTuanzi(bots.map(displayedTuanzi), undefined, random);
  return { color: tuanziLook(key).color, mascotBody: tuanziBodyId(key) };
}
