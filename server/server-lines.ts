import { APP_LANGUAGE } from "../shared/app-language.ts";
import { legacyEnglish, zh } from "./server-line-packs.ts";

export type ServerLineKey = Extract<keyof typeof zh, `server.${string}`>;

export function serverLine(_language: string | undefined, key: ServerLineKey, params?: Readonly<Record<string, string | number>>): string {
  const template = zh[key];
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
  return matcherOf(zh[key]).test(text) || matcherOf(legacyEnglish[key]).test(text);
}

export const conversationLanguage = (_threadId: string): string => APP_LANGUAGE;

/** The language of a line addressed to a person. */
export type LineLanguage = (person?: string) => string | undefined;
