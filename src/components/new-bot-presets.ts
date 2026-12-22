import { freshTuanzi, tuanziBodyId, tuanziLook, type TuanziVariantKey } from "../../shared/tuanzi-bodies";
import { activeLocale, t } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";

export function colorForTuanziVariant(variant: TuanziVariantKey) {
  return tuanziLook(variant).color;
}

export function pickFreshTuanzi(
  existingBodies: readonly (string | null | undefined)[],
  avoid?: TuanziVariantKey,
  random: () => number = Math.random,
) {
  const variant = freshTuanzi(existingBodies, avoid, random);
  return { variant, bodyId: tuanziBodyId(variant), color: colorForTuanziVariant(variant) };
}

const ZH_NAMES = [
  "望舒", "松间月", "青瓷", "知微", "清欢", "听雨", "墨韵", "栖霞",
  "白露", "扶光", "星河", "疏影", "知秋", "枕书", "微澜", "云岫",
  "松雪", "云帆", "素雪", "晚晴", "青莲", "鹤鸣", "明月", "南山",
  "采薇", "景行", "清扬", "含章", "竹影君", "听雪客", "观星客", "拾光者",
];

const EN_NAMES = [
  "Wren", "Scout", "Quill", "Sage", "Atlas", "Echo", "Vera", "Lens",
  "Fern", "Milo", "Cora", "Theo", "Iris", "Nora", "Juno", "Owen",
];

export function pickRandomBotName(
  existingNames: readonly string[],
  currentName = "",
  random: () => number = Math.random,
): string {
  const pool = activeLocale().startsWith("zh") ? ZH_NAMES : EN_NAMES;
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  if (currentName.trim()) taken.add(currentName.trim().toLowerCase());
  const free = pool.filter((candidate) => !taken.has(candidate.toLowerCase()));
  const candidates = free.length ? free : pool.filter((candidate) => candidate.toLowerCase() !== currentName.trim().toLowerCase());
  return candidates[Math.min(candidates.length - 1, Math.floor(random() * candidates.length))] ?? pool[0]!;
}

export const ROLE_STARTER_IDS = ["general", "research", "writer", "coder", "analyst", "ops"] as const;
export type RoleStarterId = (typeof ROLE_STARTER_IDS)[number];

export interface RoleStarter {
  id: RoleStarterId;
  label: string;
  title: string;
  soul: string;
}

export function roleStarters(): RoleStarter[] {
  return ROLE_STARTER_IDS.map((id) => ({
    id,
    label: t(`newBot.setup.preset.${id}.label` as LocaleKey),
    title: t(`newBot.setup.preset.${id}.title` as LocaleKey),
    soul: t(`newBot.setup.preset.${id}.soul` as LocaleKey),
  }));
}
