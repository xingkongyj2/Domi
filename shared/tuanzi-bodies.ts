import type { MausColor } from "./wire.ts";

export const TUANZI_BODY_PREFIX = "tuanzi-" as const;

export const SPROUT_TUANZI_KEYS = [
  "blob",
  "sprout-laugh",
  "sprout-cool",
  "sprout-star",
  "sprout-tongue",
  "sprout-dizzy",
  "sprout-deadpan",
  "sprout-sleepy",
  "sprout-bandaid",
] as const;

export const PARTY_TUANZI_KEYS = [
  "ink-party",
  "party-wink",
  "party-shock",
  "party-whistle",
  "party-money",
  "party-cool",
  "party-teary",
  "party-love",
  "party-xd",
] as const;

export const CREAM_TUANZI_KEYS = [
  "cream-shy",
  "cream-cross",
  "cream-monocle",
  "cream-question",
  "cream-sweat",
  "cream-pixel",
  "cream-drool",
  "cream-kiss",
  "cream-faint",
] as const;

export const INDIGO_TUANZI_KEYS = [
  "indigo-eureka",
  "indigo-nerd",
  "indigo-steam",
  "indigo-lollipop",
  "indigo-side",
  "indigo-overload",
  "indigo-drowsy",
  "indigo-chill",
  "indigo-hum",
] as const;

export const OAT_TUANZI_KEYS = [
  "oat-cozy",
  "oat-sir",
  "oat-yawn",
  "oat-crave",
  "oat-awkward",
  "oat-grumpy",
  "oat-coolpop",
  "oat-derp",
  "oat-smooch",
] as const;

export const SAGE_TUANZI_KEYS = [
  "sage-leaf",
  "sage-huh",
  "sage-grit",
  "sage-scholar",
  "sage-judge",
  "sage-touched",
  "sage-blep",
  "sage-nap",
  "sage-hype",
] as const;

export const MIST_TUANZI_KEYS = [
  "mist-shiny",
  "mist-blank",
  "mist-confused",
  "mist-boss",
  "mist-sob",
  "mist-tune",
  "mist-ko",
  "mist-candy",
  "mist-focus",
] as const;

export const PEACH_TUANZI_KEYS = [
  "peach-cheer",
  "peach-blush",
  "peach-rage",
  "peach-yummy",
  "peach-cheeky",
  "peach-doze",
  "peach-sassy",
  "peach-spook",
  "peach-dapper",
] as const;

export const TARO_TUANZI_KEYS = [
  "taro-dream",
  "taro-coolcat",
  "taro-flirt",
  "taro-bubblecat",
  "taro-curious",
  "taro-sweet",
  "taro-effort",
  "taro-dizzyx",
  "taro-noble",
] as const;

export const ROSE_TUANZI_KEYS = [
  "rose-sweetie",
  "rose-bashful",
  "rose-adore",
  "rose-melody",
  "rose-feisty",
  "rose-wail",
  "rose-geek",
  "rose-gasp",
  "rose-silly",
] as const;

const LEGACY_KEYS = [
  ...SPROUT_TUANZI_KEYS,
  ...PARTY_TUANZI_KEYS,
  ...CREAM_TUANZI_KEYS,
  ...INDIGO_TUANZI_KEYS,
  ...OAT_TUANZI_KEYS,
  ...SAGE_TUANZI_KEYS,
  ...MIST_TUANZI_KEYS,
  ...PEACH_TUANZI_KEYS,
  ...TARO_TUANZI_KEYS,
  ...ROSE_TUANZI_KEYS,
] as const;

export const TUANZI_COLORS = [
  "yellow",
  "blue",
  "green",
  "red",
  "purple",
  "pink",
  "orange",
  "cyan",
  "teal",
  "coral",
] as const satisfies readonly MausColor[];
export const TUANZI_SHAPES = [
  "mochi",
  "spark",
  "tomato",
  "peak",
  "square",
  "bloom",
  "toast",
  "book",
  "puff",
  "cat",
  "clover",
  "cloud",
  "pebble",
  "tulip",
  "bunny",
  "heart",
  "drop",
  "bell",
] as const;
export const TUANZI_CHARMS = [
  "plain",
  "sprout",
  "specs",
  "shades",
  "bow",
  "crown",
  "buds",
  "flower",
  "stars",
  "beret",
] as const;
export type TuanziColor = (typeof TUANZI_COLORS)[number];
export type TuanziShape = (typeof TUANZI_SHAPES)[number];
export type TuanziCharm = (typeof TUANZI_CHARMS)[number];
export interface TuanziLook {
  color: TuanziColor;
  shape: TuanziShape;
  charm: TuanziCharm;
}

type MixKey = `mix-${string}`;
type LegacyKey = (typeof LEGACY_KEYS)[number];
export type TuanziVariantKey = LegacyKey | MixKey;
export type TuanziBodyId = `${typeof TUANZI_BODY_PREFIX}${TuanziVariantKey}`;

export function mixTuanzi({ color, shape, charm }: TuanziLook): MixKey {
  return `mix-${color}-${shape}-${charm}-fur`;
}

export const TUANZI_PRESETS = {
  sun: "mix-yellow-mochi-plain-fur",
  travel: "mix-blue-spark-plain-fur",
  recipes: "mix-red-tomato-sprout-fur",
  cinema: "mix-purple-peak-shades-fur",
  sheets: "mix-green-square-specs-fur",
  writing: "mix-pink-bloom-plain-fur",
  slides: "mix-red-toast-plain-fur",
  notes: "mix-blue-book-specs-fur",
  fares: "mix-green-puff-plain-fur",
  shopping: "mix-pink-cat-plain-fur",
  habits: "mix-green-clover-plain-fur",
  weather: "mix-blue-cloud-plain-fur",
  apps: "mix-purple-pebble-specs-fur",
  series: "mix-yellow-tulip-shades-fur",
  bunny: "mix-coral-bunny-bow-fur",
  valentine: "mix-pink-heart-flower-fur",
  rain: "mix-cyan-drop-buds-fur",
  music: "mix-teal-bell-stars-fur",
  painter: "mix-orange-mochi-beret-fur",
  royal: "mix-blue-cat-crown-fur",
  garden: "mix-teal-cloud-sprout-fur",
  disco: "mix-coral-spark-shades-fur",
  scholar: "mix-orange-bunny-specs-fur",
  violet: "mix-purple-bloom-bow-fur",
} as const satisfies Record<string, `mix-${TuanziColor}-${TuanziShape}-${TuanziCharm}-fur`>;

export function tuanziBodyId(key: TuanziVariantKey): TuanziBodyId {
  return `tuanzi-${key}`;
}

const looks = new Map<string, TuanziLook>();
const combinations: MixKey[] = [];
const legacyCombinations: MixKey[] = [];
for (const color of TUANZI_COLORS) {
  for (const shape of TUANZI_SHAPES) {
    for (const charm of TUANZI_CHARMS) {
      const look = { color, shape, charm };
      const key = mixTuanzi(look);
      const legacyKey: MixKey = `mix-${color}-${shape}-${charm}`;
      combinations.push(key);
      legacyCombinations.push(legacyKey);
      looks.set(key, look);
      looks.set(legacyKey, look);
    }
  }
}
const marketAliases: Partial<Record<LegacyKey, MixKey>> = {
  blob: TUANZI_PRESETS.sun,
  "sprout-cool": TUANZI_PRESETS.cinema,
  "indigo-eureka": TUANZI_PRESETS.weather,
  "oat-crave": TUANZI_PRESETS.recipes,
  "sage-leaf": TUANZI_PRESETS.habits,
  "cream-monocle": TUANZI_PRESETS.notes,
  "party-love": TUANZI_PRESETS.slides,
  "party-money": TUANZI_PRESETS.shopping,
  "sprout-star": TUANZI_PRESETS.travel,
};
const legacyColors = [
  "yellow",
  "blue",
  "cyan",
  "purple",
  "orange",
  "green",
  "blue",
  "coral",
  "purple",
  "pink",
] as const;
LEGACY_KEYS.forEach((key, index) => {
  const alias = marketAliases[key];
  looks.set(
    key,
    alias
      ? looks.get(alias)!
      : {
          color: legacyColors[Math.floor(index / 9)],
          shape: TUANZI_SHAPES[(index * 7 + 3) % TUANZI_SHAPES.length],
          charm: key.includes("cool")
            ? "shades"
            : /nerd|geek|scholar/.test(key)
              ? "specs"
              : TUANZI_CHARMS[(index * 3 + 1) % TUANZI_CHARMS.length],
        },
  );
});

export const TUANZI_VARIANT_KEYS: readonly TuanziVariantKey[] = [
  ...combinations,
  ...legacyCombinations,
  ...LEGACY_KEYS,
];
export const TUANZI_BODY_IDS = TUANZI_VARIANT_KEYS.map(tuanziBodyId);

export function isTuanziBody(value: unknown): value is TuanziBodyId {
  return (
    typeof value === "string" &&
    value.startsWith(TUANZI_BODY_PREFIX) &&
    looks.has(value.slice(TUANZI_BODY_PREFIX.length))
  );
}

export function tuanziVariantFromBodyId(bodyId: unknown): TuanziVariantKey | null {
  return isTuanziBody(bodyId) ? (bodyId.slice(TUANZI_BODY_PREFIX.length) as TuanziVariantKey) : null;
}

export function tuanziLook(key?: string | null): TuanziLook {
  return looks.get(key ?? "") ?? looks.get(TUANZI_PRESETS.sun)!;
}

const fallback: Record<MausColor, MixKey> = {
  yellow: TUANZI_PRESETS.sun,
  chrome: TUANZI_PRESETS.sun,
  silver: TUANZI_PRESETS.sun,
  blue: TUANZI_PRESETS.travel,
  red: TUANZI_PRESETS.recipes,
  green: TUANZI_PRESETS.sheets,
  pink: TUANZI_PRESETS.writing,
  purple: TUANZI_PRESETS.cinema,
  orange: TUANZI_PRESETS.painter,
  cyan: TUANZI_PRESETS.rain,
  teal: TUANZI_PRESETS.music,
  coral: TUANZI_PRESETS.bunny,
};

const formerShapes = new Map<string, TuanziShape>([
  ["star", "spark"],
  ["squircle", "square"],
  ["circle", "mochi"],
  ["blob", "mochi"],
  ["drop", "drop"],
  ["capsule", "pebble"],
  ["diamond", "spark"],
  ["hexagon", "book"],
  ["shield", "peak"],
  ["obj-cloud", "cloud"],
  ["obj-cat", "cat"],
  ["cat", "cat"],
  ["obj-bunny", "bunny"],
  ["obj-book", "book"],
]);

export function lookForColor(color: MausColor, body?: string | null): TuanziLook {
  const base = tuanziLook(fallback[color]);
  const shape = body && formerShapes.get(body);
  return shape ? { ...base, shape, charm: "plain" } : base;
}

export function displayedTuanzi({
  color,
  mascotBody,
}: {
  color: MausColor;
  mascotBody?: string | null;
}): TuanziBodyId {
  const key = tuanziVariantFromBodyId(mascotBody);
  return tuanziBodyId(mixTuanzi(key ? tuanziLook(key) : lookForColor(color, mascotBody)));
}

export function freshTuanzi(
  existing: readonly (string | null | undefined)[],
  avoid?: TuanziVariantKey,
  random: () => number = Math.random,
): MixKey {
  const worn = new Set<MixKey>();
  for (const body of existing) {
    const key = tuanziVariantFromBodyId(body);
    if (key) worn.add(mixTuanzi(tuanziLook(key)));
  }
  const current = avoid ? mixTuanzi(tuanziLook(avoid)) : undefined;
  const free = combinations.filter((key) => key !== current && !worn.has(key));
  const pool = free.length ? free : combinations.filter((key) => key !== current);
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]!;
}
