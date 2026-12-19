import { APP_LANGUAGE } from "../../shared/app-language";
import zh from "./zh.json";

export type LocaleKey = keyof typeof zh;
export type LocalePack = Partial<Record<LocaleKey, string>>;

const packLoaders = {
  en: () => import("./en.json"),
  zh: async () => ({ default: zh }),
} satisfies Record<string, () => Promise<{ default: LocalePack }>>;

export type PackName = keyof typeof packLoaders;

/** Every language tag the app answers to, and the pack it shows. */
export const localePacks: Readonly<Record<string, PackName>> = {
  ...(import.meta.env.MODE === "test" ? { en: "en" as const } : {}),
  zh: "zh",
  "zh-cn": "zh",
  "zh-hans": "zh",
  "zh-sg": "zh",
  "zh-hant": "zh",
  "zh-hk": "zh",
  "zh-mo": "zh",
  "zh-tw": "zh",
};

/** The packs this page has loaded, under every tag that shows them. */
export const locales: Record<string, LocalePack> = import.meta.env.MODE === "test" ? {} : { [APP_LANGUAGE]: zh };

export async function loadLocalePack(tag: string): Promise<LocalePack | undefined> {
  if (import.meta.env.MODE !== "test") return zh;
  const name = localePacks[tag];
  if (locales[tag] || !name) return locales[tag];
  const pack: LocalePack = (await packLoaders[name]()).default;
  for (const [alias, shown] of Object.entries(localePacks)) if (shown === name) locales[alias] ??= pack;
  return pack;
}
