import { catalogSection } from "./app-copy.ts";
import { APP_LOCALE } from "./app-language.ts";

export interface HelperFollowupFacts {
  /** "own": an AI of the person's own answers; "backup": only the free backup model works; "none": no AI yet. */
  ai: "own" | "backup" | "none";
  /** The apps every bot here can use, by name. */
  apps: string[];
  /** The person's other bots, and the routines running here, when it looked. */
  bots: number;
  routines: number;
  /** On a team, for someone who can't connect an AI: the name of the person who does; empty until the team's owner has
   * opened the team. */
  connects?: string;
}

export interface HelperFollowupField {
  helperFollowup?: HelperFollowupFacts;
}

/** At most this many app names; the rest are counted. */
export const FOLLOWUP_APP_NAMES = 3;

export const FOLLOWUP_COPY = catalogSection("helperIntro.followup.");

export type FollowupKey = keyof typeof FOLLOWUP_COPY;
type Say = (key: FollowupKey, params?: Record<string, string | number>) => string;

function counted(say: Say, count: number, none: FollowupKey, one: FollowupKey, many: FollowupKey): string {
  return count <= 0 ? say(none) : count === 1 ? say(one) : say(many, { count });
}

/** The follow-up in `say`'s language; `list` joins app names as that language does. */
export function followupText(facts: HelperFollowupFacts, say: Say, list: (items: string[]) => string): string {
  if (facts.ai !== "own") {
    const none = facts.ai === "none", connects = facts.connects;
    if (connects === undefined) return say(none ? "helperIntro.followup.noAi" : "helperIntro.followup.backup");
    if (connects) return say(none ? "helperIntro.followup.noAiOwner" : "helperIntro.followup.backupOwner", { name: connects });
    return say(none ? "helperIntro.followup.noAiTeamOwner" : "helperIntro.followup.backupTeamOwner");
  }
  const found = say("helperIntro.followup.found");
  if (facts.apps.length) {
    const shown = facts.apps.slice(0, FOLLOWUP_APP_NAMES);
    const rest = facts.apps.length - shown.length;
    return `${found} ${say("helperIntro.followup.apps", { apps: list(rest > 0 ? [...shown, say("helperIntro.followup.more", { count: rest })] : shown) })}`;
  }
  const middle = facts.bots <= 0 && facts.routines <= 0 ? say("helperIntro.followup.empty") : say("helperIntro.followup.counts", {
    bots: counted(say, facts.bots, "helperIntro.followup.botsNone", "helperIntro.followup.botOne", "helperIntro.followup.bots"),
    routines: counted(say, facts.routines, "helperIntro.followup.routinesNone", "helperIntro.followup.routineOne", "helperIntro.followup.routines"),
  });
  return `${found} ${middle} ${say("helperIntro.followup.offer")}`;
}

export function helperFollowupText(facts: HelperFollowupFacts): string {
  const fill = (key: FollowupKey, params?: Record<string, string | number>) =>
    FOLLOWUP_COPY[key].replace(/\{(\w+)\}/g, (match, name: string) => (params && name in params ? String(params[name]) : match));
  return followupText(facts, fill, (items) => new Intl.ListFormat(APP_LOCALE, { style: "long", type: "conjunction" }).format(items));
}
