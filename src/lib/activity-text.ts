import type { LocaleKey } from "@/locales";
import { hasLocaleKey, intlLocale, t, tFromServer } from "@/lib/i18n";
import type { Message } from "@/state/store";
import { isReferenceParam, type ServerTextParams } from "../../shared/server-text";

type NoticeTool = Pick<NonNullable<Message["tool"]>, "nameCode" | "nameParams">;

/** The quiet line under a reply that saved to its conversation's own notes: it never stands in for the reply. */
export function isSavedToThreadLine(message: { tool?: { nameCode?: string } | null }): boolean {
  return message.tool?.nameCode === "chat.notice.savedToThread";
}

export function isNoticeCode(code: string | undefined): code is string {
  return code?.startsWith("chat.notice.") === true;
}


function wordedParams(params: ServerTextParams | undefined): ServerTextParams | undefined {
  if (!params) return undefined;
  const worded: ServerTextParams = {};
  for (const [name, value] of Object.entries(params)) {
    if (!isReferenceParam(name, value)) worded[name] = value;
    else if (typeof value === "string" && hasLocaleKey(value)) worded[name] = t(value);
    else throw new Error(`unknown notice part ${value}`);
  }
  if (typeof params.resetsAt === "number" && typeof params.timeZone === "string") {
    const when = new Intl.DateTimeFormat(intlLocale(), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: params.timeZone }).format(params.resetsAt);
    worded.resets = `${when} (${params.timeZone})`;
  }
  return worded;
}

/** Only `chat.notice.*` keys are taken, so a stored row cannot make the app show any other catalog string. */
export function noticeText(code: string | undefined, stored: string, params?: ServerTextParams): string {
  if (!isNoticeCode(code)) return stored;
  try {
    return noticeWords(code, params);
  } catch {
    return stored;
  }
}

/** Throws when this build lacks the key, a part or a param, so the caller keeps the stored text. */
export function noticeWords(code: string, params?: ServerTextParams): string {
  if (!isNoticeCode(code) || !hasLocaleKey(code)) throw new Error(`unknown notice ${code}`);
  const worded = wordedParams(params) ?? {};
  if ([...t(code as LocaleKey).matchAll(/\{(\w+)\}/g)].some(([, name]) => !Object.hasOwn(worded, name!))) throw new Error(`notice ${code} lacks a param`);
  return t(code as LocaleKey, worded);
}

export function activityText(tool: NoticeTool, stored: string): string {
  return noticeText(tool.nameCode, stored, tool.nameParams);
}


const LINE_PREFIXES = ["routines.server.", "chat.notice."];

function matchesStoredLine(code: LocaleKey, stored: string, params: ServerTextParams): boolean {
  const template = t(code);
  const fields = [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]!);
  if (fields.some((name) => !Object.hasOwn(params, name))) return false;
  if (t(code, wordedParams(params)) === stored) return true;
  if (fields.length === 0) return stored === "Nothing new since the last check" && code === "routines.server.nothingNew";
  return fields.every((name) => isReferenceParam(name, params[name]!) || stored.includes(String(params[name])));
}

export function routineLineText(code: string | undefined, stored: string, params: ServerTextParams = {}): string {
  if (!code || !LINE_PREFIXES.some((prefix) => code.startsWith(prefix)) || !hasLocaleKey(code)) return stored;
  try {
    return matchesStoredLine(code, stored, params) ? tFromServer(code, stored, wordedParams(params)) : stored;
  } catch {
    return stored;
  }
}
