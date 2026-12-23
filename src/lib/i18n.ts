import { productName } from "@/lib/brand";
import type { LocaleKey } from "@/locales";
import zh from "@/locales/zh.json" with { type: "json" };
import { APP_LANGUAGE, APP_LOCALE } from "../../shared/app-language";

export const activeLocale = (): string => APP_LANGUAGE;
export const intlLocale = (_system?: string): string => APP_LOCALE;
export const knownLocales = () => new Set<string>([APP_LANGUAGE]);
export const documentLanguage = (_code: string) => APP_LOCALE;
export const resolveLocale = (_tag: string | undefined, _available: ReadonlySet<string>) => APP_LANGUAGE;
export const setLocale = (_tag: string | undefined) => APP_LANGUAGE;
export const loadLocale = async (_tag: string | undefined) => APP_LANGUAGE;

export function hasLocaleKey(key: string): key is LocaleKey {
  return Object.hasOwn(zh, key);
}

export function tFromServer(key: string | undefined, fallback: string, params?: Record<string, string | number>): string;
export function tFromServer(key: string | undefined, fallback: string | undefined, params?: Record<string, string | number>): string | undefined;
export function tFromServer(key: string | undefined, fallback: string | undefined, params?: Record<string, string | number>): string | undefined {
  if (!key || !hasLocaleKey(key)) return fallback;
  const template = zh[key];
  const unfilled = [...template.matchAll(/\{(\w+)\}/g)].some(([, name]) => !params || !Object.hasOwn(params, name!));
  return unfilled ? fallback : t(key as LocaleKey, params);
}

/** `{app}` is the product's name as a person reads it (productName) unless `params` names it. */
export function t(key: LocaleKey, params?: Record<string, string | number>): string {
  const template = zh[key] ?? key;
  if (!params && !template.includes("{app}")) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    params && name in params ? String(params[name]) : name === "app" ? productName() : match,
  );
}
