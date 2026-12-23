import { APP_LANGUAGE } from "../../shared/app-language";
import zh from "./zh.json" with { type: "json" };

export type LocaleKey = keyof typeof zh;
export type LocalePack = Partial<Record<LocaleKey, string>>;

export const locales: Readonly<Record<string, LocalePack>> = { [APP_LANGUAGE]: zh };
export const localePacks = { [APP_LANGUAGE]: APP_LANGUAGE } as const;
export const loadLocalePack = async (_tag: string) => zh;
