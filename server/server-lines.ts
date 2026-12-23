import type { GroupGoalRunStatus } from "../shared/group-goal-run.ts";
import { APP_LANGUAGE } from "../shared/app-language.ts";
import { zh } from "./server-line-packs.ts";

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

const storedLines: Partial<Record<ServerLineKey, RegExp>> = {
  "server.rooms.held": /^.+ is held \(stopped by you\) — @mention it or say resume$/s,
  "server.rooms.turnStalled.one": /^.+'s room turn made no progress for \d+ minute and was stopped$/s,
  "server.rooms.turnStalled.many": /^.+'s room turn made no progress for \d+ minutes and was stopped$/s,
  "server.teammates.waitCardClosed": /^The card it waited on was replaced or closed$/,
  "server.rooms.postedIn": /^Posted in .+$/s,
  "server.reports.when.minutes": /^in about \d+ minutes$/,
};

export function isServerLine(key: ServerLineKey, text: string): boolean {
  return matcherOf(zh[key]).test(text) || storedLines[key]?.test(text) === true;
}

export const conversationLanguage = (_threadId: string): string => APP_LANGUAGE;

/** The language of a line addressed to a person. */
export type LineLanguage = (person?: string) => string | undefined;

/** A goal card's text for clients that show no cards, by how the goal stands. */
export const GOAL_STATE: Record<GroupGoalRunStatus, ServerLineKey> = {
  working: "server.teammates.goal.working",
  completed: "server.teammates.goal.completed",
  "needs-input": "server.teammates.goal.needsInput",
  blocked: "server.teammates.goal.blocked",
  "limit-reached": "server.teammates.goal.limitReached",
  paused: "server.teammates.goal.paused",
  stopped: "server.teammates.goal.stopped",
  failed: "server.teammates.goal.failed",
};
