import { describe, expect, it } from "vitest";

import zh from "../src/locales/zh.json";
import {
  cloudLimitFromBody, cloudLimitSentence, cloudRefusal, PLACE_COPY, PLACE_STATES, PLACE_WORDS, placeRowText, placeRowView, placeState, placeView, placeViewOf,
  type PlaceFacts, type PlaceParams, type PlaceSource, type PlaceState,
} from "./place-view.ts";

/** Every param any line or action names, so a state always reads whole. */
const PARAMS: PlaceParams = {
  bot: "Scout", engine: "Claude", model: "Llama", computer: "Team desk", hours: 50, month: "November",
  plan: "Pro", max: 2, holders: ["Ada", "Bo"], words: "Start the Boat plan to create sandboxes.", reason: "CUA Driver is not ready.",
  cause: "the Local VM is not ready",
};

const facts = (patch: Partial<PlaceFacts> = {}): PlaceFacts => ({
  place: "cloud", server: "my-cloud", bot: "Scout", boat: "included", role: "admin", toolsAllowComputer: true,
  engine: { name: "Claude", model: "Claude Fable 5", computer: true,  signedIn: true },
  ...patch,
});

describe("U1: one line and at most one action for every state", () => {
  it.each(["vm", "cc-at-once", "cc-needs-key"] as const)("keeps %s informative without offering a missing settings destination", (state) => {
    expect(placeViewOf(state, PARAMS, { role: "admin", mode: "advanced" }).action).toBeNull();
    expect(placeRowText({ state, params: PARAMS, source: "works-on" })).not.toContain("设置 → 桌面");
  });

  it("words every state whole, for an Admin and for a User", () => {
    for (const state of PLACE_STATES) {
      for (const role of ["admin", "user"] as const) {
        const view = placeViewOf(state, PARAMS, { role, server: "my-cloud" });
        expect(view.short.trim(), state).not.toBe("");
        expect(view.line.trim(), state).not.toBe("");
        // one message: no second paragraph, no placeholder left unfilled
        expect(view.line, state).not.toMatch(/\n|\{\w+\}/);
        expect(view.short, state).not.toMatch(/\{\w+\}/);
        if (view.action) expect(view.action.label, state).not.toMatch(/^$|\{\w+\}/);
      }
    }
  });

  it("gives a User no action that changes a setting, and says who can", () => {
    for (const state of PLACE_STATES) {
      const admin = placeViewOf(state, PARAMS, { role: "admin", server: "my-cloud" });
      const user = placeViewOf(state, PARAMS, { role: "user", server: "my-cloud" });
      if (!admin.action || admin.action.id === "try-again" || admin.action.id === "watch" || admin.action.id === "clear-pin" || admin.action.id === "open-computer-panel") {
        expect(user, state).toEqual(admin);
        continue;
      }
      // Starting a computer early is a shortcut: a User's own message starts it.
      if (admin.action.id === "start" || admin.action.id === "wake") {
        expect(user, state).toEqual({ ...admin, action: null });
        continue;
      }
      expect(user.action, state).toBeNull();
      expect(user.line, state).toBe(`${admin.line} 请联系管理员更改。`);
    }
  });

  it("mirrors zh.json exactly, key for key", () => {
    const catalog = zh as Record<string, string>;
    for (const [key, value] of Object.entries(PLACE_COPY)) expect(catalog[key], key).toBe(value);
    const mirrored = new Set(Object.keys(PLACE_COPY));
    const inCatalog = Object.keys(catalog).filter((key) => /^place\.(view|action)\./.test(key) || key === "place.askAdmin" || key === "place.backOnAuto");
    expect(inCatalog.filter((key) => !mirrored.has(key))).toEqual([]);
  });

  it("keeps jargon out of what subscribers read", () => {
    // Boat is named where its account is needed, and credited (our sponsor) where a bot first gets its cloud desktop.
    const boatAllowed = new Set<PlaceState>(["cc-needs-key", "cc-provider", "cc-new"]);
    for (const state of PLACE_STATES) {
      const view = placeViewOf(state, { ...PARAMS, words: "x" }, { role: "admin", server: "my-cloud" });
      const words = `${view.short} ${view.line} ${view.action?.label ?? ""}`;
      if (!boatAllowed.has(state)) expect(words, state).not.toMatch(/Boat/);
      expect(words, state).not.toMatch(/\bbox\b|OMB|Hosted desktop|Cloud box|Works on to Auto|\btools?\b/i);
      if (state.startsWith("cc-")) expect(words, state).not.toMatch(/\bVM\b/);
    }
    for (const [id, sentence] of Object.entries(PLACE_WORDS)) {
      expect(sentence, id).not.toMatch(/\bbox\b|OMB|Hosted desktop|Cloud box|Works on to Auto|\btools?\b/i);
      expect(sentence, id).not.toMatch(/Boat/);
    }
  });

  it("uses the plan's state table copy", () => {
    const admin = { role: "admin" as const, server: "my-cloud" as const };
    expect(placeViewOf("cc-no-hours", { hours: 50, month: "November" }, admin)).toMatchObject({
      short: "时长已用完", line: "本月的 50 小时云端桌面时长已用完，将于 November 1 日恢复。",
      action: { id: "see-plan", label: "查看你的方案" },
    });
    expect(placeViewOf("cc-at-once", { plan: "Personal", max: 1, holders: ["Ada"] }, admin).line)
      .toBe("你的 Personal 方案包含 1 台云端桌面，目前由Ada使用。");
    expect(placeViewOf("cc-at-once", { plan: "Pro", max: 2, holders: ["Ada", "Bo"] }, admin).line)
      .toBe("你的 Pro 方案包含 2 台云端桌面，目前由Ada和Bo使用。");
    // A refusal known only by its code still reads whole.
    expect(placeViewOf("cc-at-once", { plan: "Pro", max: 2 }, admin).line).toBe("你的方案包含的云端桌面都在使用中。");
    expect(placeViewOf("cc-no-hours", {}, admin).line).toBe("本月的云端桌面时长已用完。");
    expect(placeViewOf("cc-no-hours", { trial: true }, admin)).toMatchObject({
      line: "免费试用的云端桌面时长已用完。完整额度从第一次付款开始。", action: { id: "see-plan" },
    });
    expect(placeViewOf("cc-unavailable", {}, admin)).toMatchObject({
      short: "当前不可用", line: "云端桌面目前无法启动，这不是你的操作导致的。", action: { id: "try-again" },
    });
    expect(placeViewOf("cc-on-my-cloud", {}, { role: "admin", server: "mac" })).toMatchObject({
      line: "目前方案包含的云端桌面仅适用于 Cloud 上的机器人。", action: { id: "open-my-cloud", label: "打开 Cloud" },
    });
    expect(placeViewOf("cc-provider", { bot: "Scout", words: "Start the $20/month Boat plan." }, admin))
      .toMatchObject({ short: "无法启动", line: "你的云端桌面服务账号无法启动Scout的云端桌面：Start the $20/month Boat plan." });
  });
});

describe("placeState", () => {
  it("reads the cloud computer's facts in order: model, what it can use, sign-in, provider, state", () => {
    expect(placeState(facts({ engine: { name: "Llama", computer: false,  signedIn: true } })).state).toBe("cc-cannot");
    expect(placeState(facts({ toolsAllowComputer: false })).state).toBe("cc-tools-off");
    expect(placeState(facts({ engine: { name: "Claude", computer: true,  signedIn: false } }))).toEqual({
      state: "cc-sign-in", params: { bot: "Scout", engine: "Claude" },
    });
    expect(placeState(facts({ server: "mac", boat: "none", plan: true })).state).toBe("cc-on-my-cloud");
    expect(placeState(facts({ server: "pc", boat: "none" })).state).toBe("cc-needs-key");
    expect(placeState(facts({ server: "mac", boat: "own-key" })).state).toBe("cc-new");
    expect(placeState(facts({ computer: "starting" })).state).toBe("cc-starting");
    expect(placeState(facts({ computer: "asleep" })).state).toBe("cc-asleep");
    expect(placeState(facts({ computer: "on" })).state).toBe("cc-on");
    expect(placeState(facts({ refusal: { state: "cc-no-hours", params: { hours: 50, month: "November" } } }))).toEqual({
      state: "cc-no-hours", params: { bot: "Scout", hours: 50, month: "November" },
    });
    expect(placeState(facts({ backend: "vps" })).state).toBe("vps");
  });

  it("words the Auto line for where this server runs", () => {
    expect(placeView(facts({ place: "auto" })).line).toMatch(/使用云端桌面/);
    expect(placeView(facts({ place: "auto", server: "pc" })).line).not.toMatch(/Local VM/);
    expect(placeView(facts({ place: "auto", server: "linux" })).line).toMatch(/正在运行的私有桌面/);
    expect(placeView(facts({ engine: { name: "Claude", computer: true,  signedIn: false } })).line)
      .toBe("请先在 Cloud 上登录 Claude。Scout在它的云端桌面上也会使用它。");
  });
});

describe("a failed place, by where it came from", () => {
  const row = (source: PlaceSource, state: PlaceState = "cc-unavailable") => ({ state, params: { bot: "Scout" }, source });

  it("has its own way on per source for a passing cause", () => {
    const view = (source: PlaceSource, mode?: "simple" | "advanced") =>
      placeRowView(row(source), { role: "admin", mode, worksOnLabel: "自动" });
    expect(view("works-on").action).toEqual({ id: "try-again", label: "重试" });
    expect(view("pin", "advanced").action).toEqual({ id: "clear-pin", label: "清除此对话的位置" });
    expect(view("pin", "simple").action).toEqual({ id: "clear-pin", label: "使用 自动" });
    expect(view("auto-pin")).toMatchObject({ line: "云端桌面目前无法启动，这不是你的操作导致的。 此对话已恢复为「自动」。", action: { id: "try-again" } });
    expect(view("routine").action).toEqual({ id: "change-routine", label: "更改运行位置" });
    expect(view("room").action).toBeNull();
  });

  it("keeps a cause's own fix whatever the source", () => {
    for (const source of ["works-on", "pin", "auto-pin", "routine", "room"] as const) {
      expect(placeRowView(row(source, "cc-no-hours"), { role: "admin" }).action?.id, source).toBe("see-plan");
    }
  });

  it("stores the line and its action as words a phone can read", () => {
    expect(placeRowText({ state: "cc-no-hours", params: { bot: "Scout", hours: 50, month: "November" }, source: "works-on" }))
      .toBe("本月的 50 小时云端桌面时长已用完，将于 November 1 日恢复。 在套餐页面查看你的套餐。");
    expect(placeRowText(row("auto-pin")))
      .toBe("云端桌面目前无法启动，这不是你的操作导致的。 此对话已恢复为「自动」。 请重新发送消息。");
    expect(placeRowText(row("routine"))).toBe("云端桌面目前无法启动，这不是你的操作导致的。 更改这个例行任务的运行位置。");
    expect(placeRowText(row("room"))).toBe("云端桌面目前无法启动，这不是你的操作导致的。");
    expect(placeRowText({ state: "cc-cannot", params: { bot: "Scout", model: "Llama" }, source: "works-on" }))
      .toBe("Llama 无法使用桌面。请选择支持的模型，例如 Claude 或 ChatGPT。 在Scout的设置中选择其他模型。");
  });
});

describe("cloudRefusal reads the Admin's refusals", () => {
  const included = (message: string, code?: string, status?: number) => cloudRefusal({ message, code, status }, true);

  it("reads today's English, before the Admin sends its own codes", () => {
    expect(included("Your Pro plan's 50 cloud computer hours for October are used up. They reset on 1 November.", "limit_reached", 429))
      .toEqual({ state: "cc-no-hours", params: { plan: "Pro", hours: 50, month: "November" } });
    expect(included("Your Personal plan includes 1 cloud computer at once. Delete one to start another.", "limit_reached", 429))
      .toEqual({ state: "cc-at-once", params: { plan: "Personal", max: 1 } });
    expect(included("Your cloud computers were started too often. Try again in a minute.", "limit_reached", 429).state).toBe("cc-unavailable");
    expect(included("Cloud computers are busy right now. Try again in a few minutes.", "rate_limited", 429).state).toBe("cc-unavailable");
    expect(included("Cloud computers are temporarily unavailable. Try again later.", undefined, 503).state).toBe("cc-unavailable");
  });

  it("maps the existing inactive-plan code, and the codes the Admin is adding", () => {
    expect(included("Cloud computers are included with an active Cloud subscription.", "subscription_inactive", 402).state).toBe("cc-ended");
    expect(included("x", "hours_used").state).toBe("cc-no-hours");
    expect(included("x", "at_once").state).toBe("cc-at-once");
    expect(included("x", "too_many_starts").state).toBe("cc-unavailable");
  });

  it("reads this app's own start failures, and an own key's provider words", () => {
    expect(included("box did not become ready within 90s — retry in a minute").state).toBe("cc-no-start");
    expect(included("box desktop link could not be created").state).toBe("cc-no-start");
    expect(included("this cloud computer is being deleted — wait for it to finish, or retry Delete if it needs attention").state).toBe("cc-clearing");
    expect(cloudRefusal({ message: "Start the $20/month Boat plan to create sandboxes.", status: 402 }, false))
      .toEqual({ state: "cc-provider", params: { words: "Start the $20/month Boat plan to create sandboxes." } });
    expect(included("something new").state).toBe("cc-no-start");
  });

  it("reads a free trial's own words, so a trial gets its card too", () => {
    expect(included("Your Pro free trial's 20 cloud computer hours are used up. Your full allowance starts with your first payment on 14 Nov.", "limit_reached", 429))
      .toEqual({ state: "cc-no-hours", params: { trial: true } });
    expect(included("Your Pro free trial includes 2 cloud computers at once. Delete one to start another.", "limit_reached", 429))
      .toEqual({ state: "cc-at-once", params: { plan: "Pro", max: 2 } });
  });

  it("goes by the Admin's reason when it sends one, whatever its words say", () => {
    const limited = (limit: Parameters<typeof cloudRefusal>[0]["limit"], message = "Words this app doesn't know.") =>
      cloudRefusal({ message, code: "limit_reached", status: 429, limit }, true);
    expect(limited({ reason: "hours_used", plan: "Pro", limit: 200, used: 200.4, resetsAt: "2026-12-01T00:00:00.000Z" }))
      .toEqual({ state: "cc-no-hours", params: { plan: "Pro", hours: 200, month: "December" } });
    expect(limited({ reason: "hours_used", trial: true, plan: "Pro", limit: 20, resetsAt: "2026-11-14T09:00:00.000Z" })).toEqual({ state: "cc-no-hours", params: { trial: true } });
    expect(limited({ reason: "at_once", plan: "Max", limit: 4, used: 4 })).toEqual({ state: "cc-at-once", params: { plan: "Max", max: 4 } });
    expect(limited({ reason: "at_once" }, "Your Pro plan includes 2 cloud computers at once.")).toEqual({ state: "cc-at-once", params: {} });
    expect(limited({ reason: "too_many_starts", window: "hour" }, "Your Pro plan's 50 cloud computer hours for October are used up. They reset on 1 November.").state).toBe("cc-unavailable");
    expect(cloudRefusal({ message: "x", code: "usage_unavailable", status: 503, limit: { reason: "usage_unavailable" } }, true).state).toBe("cc-unavailable");
  });
});

describe("the Admin's limit, read and told to the bot", () => {
  it("reads `reason` and its numbers at a body's top or in its error, and nothing it doesn't know", () => {
    const fields = { reason: "hours_used", trial: true, plan: "Pro", limit: 20, used: 20.1, resetsAt: "2026-11-14T09:00:00.000Z" };
    expect(cloudLimitFromBody({ ok: false, code: "limit_reached", message: "…", ...fields, error: { code: "limit_reached", ...fields } })).toEqual(fields);
    expect(cloudLimitFromBody({ ok: false, error: { code: "limit_reached", reason: "too_many_starts", limit: 3, used: 3, window: "minute" } }))
      .toEqual({ reason: "too_many_starts", limit: 3, used: 3, window: "minute" });
    expect(cloudLimitFromBody({ reason: "at_once", trial: "yes", plan: 7, limit: -1, used: "2", resetsAt: "soon", window: "week" })).toEqual({ reason: "at_once" });
    expect(cloudLimitFromBody({ ok: false, code: "limit_reached", message: "Your Pro plan includes 2 cloud computers at once." })).toBeUndefined();
    expect(cloudLimitFromBody({ reason: "some_new_reason" })).toBeUndefined();
    expect(cloudLimitFromBody(null)).toBeUndefined();
  });

  it("names the kind of limit in one fixed sentence, from the reason or from today's words", () => {
    const told = (limit: Parameters<typeof cloudLimitSentence>[0]["limit"], message = "", code?: string) => cloudLimitSentence({ message, code, limit });
    expect(told({ reason: "hours_used", limit: 200, resetsAt: "2026-12-01T00:00:00.000Z" })).toBe("This Cloud's cloud computer hours for this month are used up; they reset on 1 December.");
    expect(told(undefined, "Your Pro plan's 50 cloud computer hours for October are used up. They reset on 1 November."))
      .toBe("This Cloud's cloud computer hours for this month are used up; they reset on 1 November.");
    expect(told({ reason: "hours_used", trial: true, resetsAt: "2026-11-14T09:00:00.000Z" }))
      .toBe("This Cloud's free trial cloud computer hours are used up; they come back on 14 Nov.");
    expect(told(undefined, "Your Pro free trial's 20 cloud computer hours are used up. Your full allowance starts with your first payment on 14 Nov."))
      .toBe("This Cloud's free trial cloud computer hours are used up; they come back on 14 Nov.");
    expect(told({ reason: "hours_used" })).toBe("This Cloud's cloud computer hours for this month are used up.");
    for (const message of ["Your Personal plan includes 1 cloud computer at once. Delete one to start another.", "Your Pro free trial includes 2 cloud computers at once. Delete 2 to start one again."]) {
      expect(told(undefined, message)).toBe("This Cloud already has as many cloud computers running as its plan allows.");
    }
    expect(told({ reason: "at_once", limit: 2 })).toBe("This Cloud already has as many cloud computers running as its plan allows.");
    expect(told({ reason: "too_many_starts", window: "hour" })).toBe("Cloud computers were started too often; try again in an hour.");
    expect(told(undefined, "Your cloud computers were woken too often. Try again tomorrow.")).toBe("Cloud computers were started too often; try again tomorrow.");
    expect(told(undefined, "Your cloud computer was woken too often. Try again in a minute.")).toBe("Cloud computers were started too often; try again in a minute.");
    expect(told({ reason: "usage_unavailable" })).toBe("Cloud computer use can't be checked right now.");
    expect(told(undefined, "Cloud computer use can't be checked right now, so new starts are paused. Try again later.", "usage_unavailable"))
      .toBe("Cloud computer use can't be checked right now.");
    // Anything else is no plan limit: the bot hears the computer's own words instead.
    expect(told(undefined, "Cloud computers are busy right now. Try again in a few minutes.", "rate_limited")).toBeNull();
    expect(told(undefined, "box did not become ready within 90s")).toBeNull();
  });
});
