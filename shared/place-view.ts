import { catalogSection } from "./app-copy.ts";
import { APP_LOCALE } from "./app-language.ts";

export type Place = "cloud" | "local";

/** Every state a place can be in. cc-* is the cloud computer. */
export const PLACE_STATES = [
  "auto", "auto-team",
  "cc-cannot", "cc-tools-off", "cc-sign-in", "cc-new", "cc-starting", "cc-waking", "cc-on", "cc-asleep",
  "cc-no-hours", "cc-at-once", "cc-unavailable", "cc-ended", "cc-no-start", "cc-clearing", "cc-provider",
  "cc-on-my-cloud", "cc-needs-key", "vps",
  "local", "local-unavailable", "vm", "vm-cannot", "place-failed",
  "off",
] as const;
export type PlaceState = (typeof PLACE_STATES)[number];

/** Where a failed place came from: the one control a person changes when it
 * can't be used. A routine and a room member are their own sources; Auto and
 * a team's shared computer name no place, so they never fail as one. */
export type PlaceSource = "works-on" | "pin" | "auto-pin" | "routine" | "room";

/** The next actions a place offers. Each is one button in the app and, on a
 * stored row, one sentence a phone can read. */
export const PLACE_ACTIONS = [
  "choose-model", "open-tools", "sign-in", "start", "wake", "watch", "see-plan", "manage-computers",
  "try-again", "open-my-cloud", "add-boat-key", "open-team-map", "open-vm-settings",
  "clear-pin", "change-routine", "open-computer-panel",
] as const;
export type PlaceActionId = (typeof PLACE_ACTIONS)[number];

/** What a failed-turn row stores about its place, beside its text,
 * so the app can word it again in the reader's language. */
export interface PlaceRow {
  state: PlaceState;
  params: PlaceParams;
  source: PlaceSource;
}

export interface PlaceParams {
  bot?: string;
  engine?: string;
  model?: string;
  computer?: string;
  hours?: number;
  month?: string;
  plan?: string;
  max?: number;
  holders?: string[];
  words?: string;
  reason?: string;
  cause?: string;
  /** The cloud desktop's limit is a free trial's. */
  trial?: boolean;
}

export interface PlaceAction {
  id: PlaceActionId;
  label: string;
}

export interface PlaceView {
  state: PlaceState;
  params: PlaceParams;
  /** A few words for a card, a grid tile or a chip row. */
  short: string;
  /** The one plain message. */
  line: string;
  action: PlaceAction | null;
}

/** Where this server runs, as the Auto line describes it. */
export type ServerKind = "my-cloud" | "mac" | "pc" | "linux" | "remote";

/** The facts a place's state is read from. */
export interface PlaceFacts {
  /** The place to describe: Auto, Off, or one of the four places. */
  place: Place | "auto" | "off";
  server: ServerKind;
  bot: string;
  /** Desktop only: signed in to a paid Domi Cloud plan (the desktop bridge). */
  plan?: boolean;
  /** Where cloud computers come from here: the plan's, the person's own Boat key, or nowhere. */
  boat: "included" | "own-key" | "none";
  /** The cloud computer's provider: Boat, or the person's own server. */
  backend?: "box" | "vps";
  engine: {
    name: string;
    model?: string;
    /** It can use computer tools. */
    computer: boolean;
    /** Not waiting on a sign-in. */
    signedIn: boolean;
  };
  /** The bot's tool selection includes the computer. */
  toolsAllowComputer: boolean;
  role: "admin" | "user";
  mode?: "simple" | "advanced";
  /** The cloud computer as last seen; unknown reads as not made yet. */
  computer?: "none" | "starting" | "waking" | "on" | "asleep";
  /** Auto uses a team's shared cloud computer by this name. */
  teamComputer?: string;
  /** This computer can be picked; `reason` says why not. */
  local?: { ready: boolean; reason?: string };
  /** A refusal already read from a failed start (cloudRefusal). */
  refusal?: { state: PlaceState; params: PlaceParams };
}

export const PLACE_COPY = catalogSection("place.");
export type PlaceKey = keyof typeof PLACE_COPY;

export const PLACE_WORDS: Record<PlaceActionId, string> = {
  "choose-model": "在{bot}的设置中选择其他模型。",
  "open-tools": "在{bot}的设置里更改可用的工具。",
  "sign-in": "在设置中登录{engine}。",
  start: "请检查这台电脑能否启动。",
  wake: "请检查这台电脑能否恢复运行。",
  watch: "正在准备电脑。",
  "see-plan": "在套餐页面查看你的套餐。",
  "manage-computers": "在设置 → 桌面 → 桌面中管理云端桌面。",
  "try-again": "请重试。",
  "open-my-cloud": "从侧边栏顶部的菜单打开我的云端。",
  "add-boat-key": "在设置 → 大模型 → 其他服务中连接云端桌面的 API 密钥（阿里云 Agent Sandbox 或 PPIO）。",
  "open-team-map": "打开团队地图进行管理。",
  "open-vm-settings": "请在设置 → 桌面 → 桌面中检查。",
  "clear-pin": "在输入框中清除这个对话指定的位置以继续。",
  "change-routine": "更改这个例行任务的运行位置。",
  "open-computer-panel": "检查电脑配置后重试。",
};

export type PlaceTranslate = (key: PlaceKey, params?: Record<string, string | number>) => string;

function fill(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(params, name) ? String(params[name]) : whole));
}

const translatePlace: PlaceTranslate = (key, params) => fill(PLACE_COPY[key], params);

/** Each state's key segment, short and line keys, and own action. */
const STATE: Record<PlaceState, { key: string; action: PlaceActionId | null }> = {
  auto: { key: "auto", action: null },
  "auto-team": { key: "autoTeam", action: "open-team-map" },
  "cc-cannot": { key: "ccCannot", action: "choose-model" },
  "cc-tools-off": { key: "ccToolsOff", action: "open-tools" },
  "cc-sign-in": { key: "ccSignIn", action: "sign-in" },
  "cc-new": { key: "ccNew", action: "start" },
  "cc-starting": { key: "ccStarting", action: "watch" },
  "cc-waking": { key: "ccWaking", action: "watch" },
  "cc-on": { key: "ccOn", action: "watch" },
  "cc-asleep": { key: "ccAsleep", action: "wake" },
  "cc-no-hours": { key: "ccNoHours", action: "see-plan" },
  "cc-at-once": { key: "ccAtOnce", action: "manage-computers" },
  "cc-unavailable": { key: "ccUnavailable", action: "try-again" },
  "cc-ended": { key: "ccEnded", action: "see-plan" },
  "cc-no-start": { key: "ccNoStart", action: "try-again" },
  "cc-clearing": { key: "ccClearing", action: "try-again" },
  "cc-provider": { key: "ccProvider", action: "try-again" },
  "cc-on-my-cloud": { key: "ccOnMyCloud", action: "open-my-cloud" },
  "cc-needs-key": { key: "ccNeedsKey", action: "add-boat-key" },
  vps: { key: "vps", action: null },
  local: { key: "local", action: null },
  "local-unavailable": { key: "localUnavailable", action: null },
  vm: { key: "vm", action: "open-vm-settings" },
  "vm-cannot": { key: "vmCannot", action: "choose-model" },
  "place-failed": { key: "placeFailed", action: "open-computer-panel" },
  off: { key: "off", action: null },
};

/** A passing cause: nothing to fix, so where the place came from decides the
 * way on (sourceAction). Every other state's action removes its cause. */
const PASSING: ReadonlySet<PlaceState> = new Set(["cc-unavailable", "cc-no-start", "cc-clearing", "cc-provider", "place-failed"]);

/** Actions that change a setting, a sign-in or the plan: a User can't take
 * them, so the line ends "Ask an Admin to change it." instead. */
const ADMIN_ONLY: ReadonlySet<PlaceActionId> = new Set([
  "choose-model", "open-tools", "sign-in", "see-plan", "manage-computers", "open-my-cloud",
  "add-boat-key", "open-team-map", "open-vm-settings", "change-routine",
]);
/** Starting or waking a computer early: a User's own message does it, so
 * there is nothing to ask anyone for. */
const ADMIN_SHORTCUT: ReadonlySet<PlaceActionId> = new Set(["start", "wake"]);

const ACTION_KEY: Record<PlaceActionId, PlaceKey> = {
  "choose-model": "place.action.chooseModel",
  "open-tools": "place.action.openTools",
  "sign-in": "place.action.signIn",
  start: "place.action.start",
  wake: "place.action.wake",
  watch: "place.action.watch",
  "see-plan": "place.action.seePlan",
  "manage-computers": "place.action.manageComputers",
  "try-again": "place.action.tryAgain",
  "open-my-cloud": "place.action.openMyCloud",
  "add-boat-key": "place.action.addBoatKey",
  "open-team-map": "place.action.openTeamMap",
  "open-vm-settings": "place.action.openVmSettings",
  "clear-pin": "place.action.clearPin",
  "change-routine": "place.action.changeRoutine",
  "open-computer-panel": "place.action.openComputerPanel",
};

export function placeState(facts: PlaceFacts): { state: PlaceState; params: PlaceParams } {
  const bot = facts.bot;
  const model = facts.engine.model || facts.engine.name;
  if (facts.place === "off") return { state: "off", params: { bot } };
  if (facts.place === "auto") {
    return facts.teamComputer
      ? { state: "auto-team", params: { bot, computer: facts.teamComputer } }
      : { state: "auto", params: { bot } };
  }
  if (facts.place === "local") {
    return facts.local?.ready === false
      ? { state: "local-unavailable", params: { bot, reason: facts.local.reason ?? "" } }
      : { state: "local", params: { bot } };
  }
  // On the person's own server (VPS) or on cloud sandbox, one rule for both.
  const vps = facts.backend === "vps";
  if (!facts.engine.computer) return { state: "cc-cannot", params: { bot, model } };
  if (!facts.toolsAllowComputer) return { state: "cc-tools-off", params: { bot } };
  if (!facts.engine.signedIn) return { state: "cc-sign-in", params: { bot, engine: facts.engine.name } };
  if (vps) return { state: "vps", params: { bot } };
  if (facts.refusal) return { state: facts.refusal.state, params: { bot, ...facts.refusal.params } };
  if (facts.boat === "none") {
    // My Cloud always has the plan's computers while the plan is active.
    if (facts.server === "my-cloud") return { state: "cc-unavailable", params: { bot } };
    return { state: facts.plan ? "cc-on-my-cloud" : "cc-needs-key", params: { bot } };
  }
  switch (facts.computer) {
    case "starting": return { state: "cc-starting", params: { bot } };
    case "waking": return { state: "cc-waking", params: { bot } };
    case "on": return { state: "cc-on", params: { bot } };
    case "asleep": return { state: "cc-asleep", params: { bot } };
    default: return { state: "cc-new", params: { bot } };
  }
}

/** Where the person goes when a passing cause stops a place: try again in
 * place, clear the pin that holds this conversation, change where the
 * routine runs. A room member's turn has no retry of its own. */
function sourceAction(source: PlaceSource, state: PlaceState): PlaceActionId | null {
  switch (source) {
    case "works-on": return state === "place-failed" ? "open-computer-panel" : "try-again";
    case "auto-pin": return "try-again";
    case "pin": return "clear-pin";
    case "routine": return "change-routine";
    case "room": return null;
  }
}

function lineKey(state: PlaceState, params: PlaceParams, server?: ServerKind): PlaceKey {
  const segment = STATE[state].key;
  if (state === "auto") {
    return server === "my-cloud" ? "place.view.auto.lineMyCloud" : server === "linux" || server === "remote" ? "place.view.auto.lineLinux" : "place.view.auto.lineDesktop";
  }
  if (state === "cc-sign-in" && server === "my-cloud") return "place.view.ccSignIn.lineMyCloud";
  if (state === "cc-no-hours" && params.trial) return "place.view.ccNoHours.lineTrial";
  // A refusal read from a code alone has no numbers or names to give.
  if (state === "cc-no-hours" && (params.hours === undefined || !params.month)) return "place.view.ccNoHours.lineUnknown";
  if (state === "cc-at-once") {
    if (!params.holders?.length || !params.plan || params.max === undefined) return "place.view.ccAtOnce.lineUnknown";
    return params.max === 1 ? "place.view.ccAtOnce.lineOne" : "place.view.ccAtOnce.lineMany";
  }
  return `place.view.${segment}.line` as PlaceKey;
}

/** Join names the way a sentence lists them, in the reader's language. */
export function listNames(names: readonly string[], locale: string = APP_LOCALE): string {
  try {
    return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(names);
  } catch {
    return names.join(", ");
  }
}

function templateParams(params: PlaceParams, locale: string): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(params)) {
    if (value === undefined) continue;
    out[name] = Array.isArray(value) ? listNames(value, locale) : value;
  }
  return out;
}

export interface PlaceContext {
  server?: ServerKind;
  role: "admin" | "user";
  mode?: "simple" | "advanced";
  source?: PlaceSource;
  /** Simple mode words a pin's way back as "Use {place}", the grid's own label. */
  worksOnLabel?: string;
  translate?: PlaceTranslate;
  locale?: string;
}

/** One state, worded: its short label, its one line and its one action. */
export function placeViewOf(state: PlaceState, params: PlaceParams, context: PlaceContext): PlaceView {
  const translate = context.translate ?? translatePlace;
  const values = templateParams(params, context.locale ?? APP_LOCALE);
  const segment = STATE[state].key;
  let line = translate(lineKey(state, params, context.server), values);
  let action: PlaceActionId | null = context.source && PASSING.has(state) ? sourceAction(context.source, state) : STATE[state].action;
  // A failed row never offers what only the panel can do on the spot.
  if (context.source && (action === "start" || action === "wake" || action === "watch")) action = null;
  if (context.source === "auto-pin") line = `${line} ${translate("place.backOnAuto")}`;
  // Simple mode leaves Local VM setup to Advanced.
  if (action === "open-vm-settings" && context.mode === "simple") action = null;
  if (action && context.role === "user" && ADMIN_SHORTCUT.has(action)) action = null;
  if (action && context.role === "user" && ADMIN_ONLY.has(action)) {
    action = null;
    line = `${line} ${translate("place.askAdmin")}`;
  }
  // Simple mode has no composer chip, so a pin's way back is the grid's
  // choice, by the grid's own name for it.
  const label = !action ? null
    : action === "clear-pin" && context.mode === "simple" && context.worksOnLabel
      ? translate("place.action.usePlace", { place: context.worksOnLabel })
      : translate(ACTION_KEY[action], values);
  return {
    state,
    params,
    short: translate(`place.view.${segment}.short` as PlaceKey, values),
    line,
    action: action && label ? { id: action, label } : null,
  };
}

/** The view of a place from its facts. */
export function placeView(facts: PlaceFacts, options: { translate?: PlaceTranslate; locale?: string } = {}): PlaceView {
  const { state, params } = placeState(facts);
  return placeViewOf(state, params, { server: facts.server, role: facts.role, mode: facts.mode, ...options });
}

/** A stored failed-turn row, worded for this reader. */
export function placeRowView(row: PlaceRow, context: Omit<PlaceContext, "source">): PlaceView {
  return placeViewOf(row.state, row.params, { ...context, source: row.source });
}

/** What the server stores as the row's words: the line and its action as a
 * sentence, so a phone that reads only the words knows both. */
export function placeRowText(row: PlaceRow, server?: ServerKind): string {
  const view = placeViewOf(row.state, row.params, { server, role: "admin", source: row.source });
  if (!view.action) return view.line;
  const words = row.source === "auto-pin" && view.action.id === "try-again"
    ? "Send your message again."
    : fill(PLACE_WORDS[view.action.id], templateParams(row.params, APP_LOCALE));
  return `${view.line} ${words}`;
}


const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
const MONTH = `(${MONTHS.join("|")})`;
const HOURS_USED = new RegExp(`Your (.+?) plan's (\\d+) cloud computer hours for \\w+ are used up\\. They reset on 1 ${MONTH}`);
const TRIAL_HOURS_USED = new RegExp(`Your (.+?) free trial's (\\d+) cloud computer hours are used up\\. Your full allowance starts with your first payment on (\\d{1,2}) (${MONTHS.map((name) => name.slice(0, 3)).join("|")})`);
const AT_ONCE = /Your (.+?) (plan|free trial) includes (\d+) cloud computers? at once/;
const TOO_OFTEN = /(?:started|woken) too often\. Try again (in a minute|in an hour|tomorrow)/;
const WINDOWS = { "in a minute": "minute", "in an hour": "hour", tomorrow: "day" } as const;
const PASSING_WORDS = [
  /cloud computers are busy right now/i, /temporarily unavailable/i, /can't be checked right now/i, /could not be reached/i,
  /returned an unexpected answer/i, /could not complete that request/i, /started too often/i, /woken too often/i,
  /included with your Cloud plan aren't available/i, /are not available right now/i, /fetch failed/i, /ECONNREFUSED/,
  /rate-limiting/i, /\b50[234]\b/,
];
const NO_START_WORDS = [
  /did not become ready/i, /desktop link could not be created/i, /could not be created or reached/i, /did not wake/i,
  /no computer yet/i, /didn't start in time/i,
];
const CLEARING_WORDS = [/is being deleted/i, /previous cloud computer deletion/i, /deletion was not confirmed/i, /deletion is still being reconciled/i];

/** Why the Admin turned a start of a plan's cloud desktop away, by its own limits. */
export const CLOUD_LIMIT_REASONS = ["hours_used", "at_once", "too_many_starts", "usage_unavailable"] as const;
export type CloudLimitReason = (typeof CLOUD_LIMIT_REASONS)[number];

/** The Admin's refusal of a start, beside its code and sentence: `reason`;
 * `trial` while the Cloud is on a free trial; the plan's name; the limit and
 * what is used of it; when it lifts (ISO: for a trial's hours, its first
 * payment); and, for starts, the window whose limit was reached. */
export interface CloudLimit {
  reason: CloudLimitReason;
  trial?: boolean;
  plan?: string;
  limit?: number;
  used?: number;
  resetsAt?: string;
  window?: "minute" | "hour" | "day";
}

/** A refusal body's limit fields, at its top or in its `error`; undefined
 * from an Admin that sends no `reason`, or one this app doesn't know. */
export function cloudLimitFromBody(body: unknown): CloudLimit | undefined {
  const top = body && typeof body === "object" ? body as Record<string, unknown> : undefined;
  const nested = top?.error && typeof top.error === "object" ? top.error as Record<string, unknown> : undefined;
  const fields = typeof top?.reason === "string" ? top : nested;
  const reason = fields?.reason;
  if (!fields || !(CLOUD_LIMIT_REASONS as readonly unknown[]).includes(reason)) return undefined;
  const count = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
  const limit = count(fields.limit), used = count(fields.used);
  const plan = typeof fields.plan === "string" && fields.plan.length <= 40 ? fields.plan : undefined;
  const resetsAt = typeof fields.resetsAt === "string" && !Number.isNaN(Date.parse(fields.resetsAt)) ? fields.resetsAt : undefined;
  const window = fields.window === "minute" || fields.window === "hour" || fields.window === "day" ? fields.window : undefined;
  return {
    reason: reason as CloudLimitReason, ...(fields.trial === true ? { trial: true } : {}), ...(plan ? { plan } : {}),
    ...(limit !== undefined ? { limit } : {}), ...(used !== undefined ? { used } : {}), ...(resetsAt ? { resetsAt } : {}), ...(window ? { window } : {}),
  };
}

type CloudFailure = { message: string; code?: string; status?: number; limit?: CloudLimit };
type LimitRead = { reason: CloudLimitReason; trial: boolean; plan?: string; max?: number; month?: string; resets?: string; window?: CloudLimit["window"] };

function readLimit(failure: CloudFailure): LimitRead | null {
  const { limit, code } = failure;
  const message = failure.message.trim();
  if (limit) {
    const at = limit.resetsAt ? new Date(limit.resetsAt) : null;
    const month = at ? MONTHS[at.getUTCMonth()] : undefined;
    return {
      reason: limit.reason, trial: limit.trial === true, ...(limit.plan ? { plan: limit.plan } : {}), ...(limit.limit !== undefined ? { max: limit.limit } : {}),
      ...(at && month && !limit.trial ? { month } : {}),
      ...(at && month ? { resets: `${at.getUTCDate()} ${limit.trial ? month.slice(0, 3) : month}` } : {}),
      ...(limit.window ? { window: limit.window } : {}),
    };
  }
  if ((CLOUD_LIMIT_REASONS as readonly unknown[]).includes(code)) return { reason: code as CloudLimitReason, trial: false };
  const hours = HOURS_USED.exec(message);
  if (hours) return { reason: "hours_used", trial: false, plan: hours[1], max: Number(hours[2]), month: hours[3], resets: `1 ${hours[3]}` };
  const trialHours = TRIAL_HOURS_USED.exec(message);
  if (trialHours) return { reason: "hours_used", trial: true, plan: trialHours[1], max: Number(trialHours[2]), resets: `${trialHours[3]} ${trialHours[4]}` };
  const atOnce = AT_ONCE.exec(message);
  if (atOnce) return { reason: "at_once", trial: atOnce[2] === "free trial", plan: atOnce[1], max: Number(atOnce[3]) };
  const often = TOO_OFTEN.exec(message);
  if (often) return { reason: "too_many_starts", trial: false, window: WINDOWS[often[1] as keyof typeof WINDOWS] };
  if (code === "usage_unavailable") return { reason: "usage_unavailable", trial: false };
  return null;
}

/** The Admin's refusal of a start, worded for the bot, so it never says one
 * limit is another; null for any other failure. */
export function cloudLimitSentence(failure: CloudFailure): string | null {
  const limit = readLimit(failure);
  switch (limit?.reason) {
    case "hours_used":
      return limit.trial
        ? `This Cloud's free trial cloud computer hours are used up${limit.resets ? `; they come back on ${limit.resets}` : ""}.`
        : `This Cloud's cloud computer hours for this month are used up${limit.resets ? `; they reset on ${limit.resets}` : ""}.`;
    case "at_once":
      return "This Cloud already has as many cloud computers running as its plan allows.";
    case "too_many_starts":
      return `Cloud computers were started too often; try again ${limit.window === "minute" ? "in a minute" : limit.window === "day" ? "tomorrow" : limit.window === "hour" ? "in an hour" : "later"}.`;
    case "usage_unavailable":
      return "Cloud computer use can't be checked right now.";
    default:
      return null;
  }
}

/** The Admin's `reason` comes first, then its codes; from an Admin that
 * sends neither, its English is read. `included`: the plan's computers, not
 * the person's own Boat key, whose provider's words are shown as they are. */
export function cloudRefusal(failure: CloudFailure, included: boolean): { state: PlaceState; params: PlaceParams } {
  const message = failure.message.trim();
  const code = failure.code;
  const limit = readLimit(failure);
  if (limit?.reason === "hours_used") {
    if (limit.trial) return { state: "cc-no-hours", params: { trial: true } };
    return { state: "cc-no-hours", params: limit.plan && limit.max !== undefined && limit.month ? { plan: limit.plan, hours: limit.max, month: limit.month } : {} };
  }
  if (limit?.reason === "at_once") {
    return { state: "cc-at-once", params: limit.plan && limit.max !== undefined ? { plan: limit.plan, max: limit.max } : {} };
  }
  if (code === "subscription_inactive") return { state: "cc-ended", params: {} };
  if (limit || code === "rate_limited" || code === "usage_unavailable" || code === "service_unavailable"
    || code === "upstream_unavailable" || code === "invalid_response" || code === "upstream_error") {
    return { state: "cc-unavailable", params: {} };
  }
  // A start that failed and left its new computer still being removed
  // didn't start; the next attempt meets the removal.
  if (NO_START_WORDS.some((words) => words.test(message))) return { state: "cc-no-start", params: {} };
  if (CLEARING_WORDS.some((words) => words.test(message))) return { state: "cc-clearing", params: {} };
  if ((failure.status ?? 0) >= 500 || PASSING_WORDS.some((words) => words.test(message))) return { state: "cc-unavailable", params: {} };
  if (!included && message) return { state: "cc-provider", params: { words: message.replace(/[\s.]+$/, "") + "." } };
  return { state: "cc-no-start", params: {} };
}
