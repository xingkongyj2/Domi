import en from "../src/locales/en.json" with { type: "json" };
import { byLanguage } from "./language.ts";

export type ServerLineKey = Extract<keyof typeof en, `server.${string}`>;
type Pack = Partial<Record<string, string>>;

const ENGLISH: Pack = en;
const packs: { en: Pack } & Record<string, Pack> = { en: ENGLISH };

export function addServerLinePacks(more: Readonly<Record<string, Pack>>): void {
  Object.assign(packs, more, { en: ENGLISH });
}

/** The line in `language` (a language tag; undefined reads as English), with each `{name}` filled from `params`. A key
 * the language has no words for yet reads in English, as the app's own screens do. */
export function serverLine(language: string | undefined, key: ServerLineKey, params?: Readonly<Record<string, string | number>>): string {
  const template = byLanguage(packs, language)[key] ?? ENGLISH[key] ?? key;
  return params ? template.replace(/\{(\w+)\}/g, (match, name: string) => (Object.hasOwn(params, name) ? String(params[name]) : match)) : template;
}

const escaped = (text: string) => text.replace(/[.*+?^$()|[\]{}\\]/g, "\\$&");
const matchers = new Map<string, RegExp>();
/** A line's template as a pattern: its words as written, any text where a `{name}` goes. */
function matcherOf(template: string): RegExp {
  let matcher = matchers.get(template);
  if (!matcher) {
    matcher = new RegExp(["^", template.split(/\{\w+\}/).map(escaped).join("[\\s\\S]+"), "$"].join(""));
    matchers.set(template, matcher);
  }
  return matcher;
}

/** Matches stored system lines in both Chinese and legacy English, with any placeholder values. */
export function isServerLine(key: ServerLineKey, text: string): boolean {
  return Object.values(packs).some((pack) => {
    const template = pack[key];
    return template !== undefined && matcherOf(template).test(text);
  });
}

let languageOf: (threadId: string) => string | undefined = () => undefined;
export function setConversationLanguage(resolver: (threadId: string) => string | undefined): void {
  languageOf = resolver;
}
/** The language a line in this conversation is written in, for code with no person or language of its own at hand. */
export const conversationLanguage = (threadId: string): string | undefined => languageOf(threadId);

/** The language of a line addressed to a person. */
export type LineLanguage = (person?: string) => string | undefined;
