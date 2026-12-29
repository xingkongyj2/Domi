import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Bot, InstanceInfo, Message } from "@/state/store";
import { failedTurnCause, failedTurnTool } from "../../shared/failed-turn";
import { placeRowText, type PlaceRow } from "../../shared/place-view";

const fixture = vi.hoisted(() => {
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
  return { dispatch: vi.fn(), advanced: false, ownerOrAdmin: null as boolean | null, bots: [] as Bot[], config: {} as Record<string, unknown> };
});
vi.mock("@/state/store", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/state/store")>();
  return { ...original, useStore: () => ({
    state: { ...original.initialState, config: fixture.config, instances: [] as InstanceInfo[], bots: fixture.bots },
    dispatch: fixture.dispatch, refreshInstances: vi.fn(), refreshModels: vi.fn(),
  }) };
});
vi.mock("./DesktopCapabilities", async (importOriginal) => ({
  ...await importOriginal<typeof import("./DesktopCapabilities")>(),
  useDesktopCapabilities: () => ({ capabilities: { dictation: { available: false }, host: { packaged: true, platform: "darwin" }, localComputer: { available: true } }, ready: true }),
  useCaptionChrome: () => ({}),
}));
vi.mock("@/lib/interface-mode", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/interface-mode")>(),
  useAdvancedMode: () => fixture.advanced,
}));
vi.mock("@/lib/use-owner-or-admin", () => ({ useOwnerOrAdmin: () => fixture.ownerOrAdmin }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

const { FailedTurnRow } = await import("./ChatView");
const { panelCloudRefusal, placeRowViewFor } = await import("@/lib/place-view");

const stored = (place: PlaceRow): NonNullable<Message["tool"]> => failedTurnTool(placeRowText(place), { place });
const hours: PlaceRow = { state: "cc-no-hours", params: { bot: "Scout", plan: "Pro", hours: 50, month: "November" }, source: "works-on" };

function show(tool: NonNullable<Message["tool"]>, onRetry?: () => void) {
  const html = renderToStaticMarkup(createElement(FailedTurnRow, { tool, engine: undefined, botId: "scout", threadId: "thread-scout", onRetry }));
  const buttons = html.match(/<button[^>]*>[\s\S]*?<\/button>/g) ?? [];
  return { html, buttons };
}

beforeEach(() => {
  fixture.dispatch = vi.fn();
  fixture.advanced = false;
  fixture.ownerOrAdmin = null;
  fixture.config = {};
  fixture.bots = [{ id: "scout", name: "Scout", computer: "cloud", modelSelection: { instanceId: "claude", model: "m" } } as Bot];
});

describe("J11: a failed place's row", () => {
  it("says no hours are left in one line, with one button: See your plan", () => {
    const { html, buttons } = show(stored(hours), vi.fn());
    expect(html).toContain("This month&#x27;s 50 cloud desktop hours are used up. They come back on 1 November.");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toContain("See your plan");
    expect(html).not.toContain("Retry");
    expect(html).not.toContain("<details");
  });

  it("offers Try again only where the conversation can retry", () => {
    const passing = stored({ state: "cc-unavailable", params: { bot: "Scout" }, source: "works-on" });
    expect(show(passing, vi.fn()).buttons).toHaveLength(1);
    expect(show(passing, vi.fn()).buttons[0]).toContain("Try again");
    expect(show(passing).buttons).toHaveLength(0);
  });

  it("leads a person's pin back to the grid's choice in Simple, and to the composer's in Advanced", () => {
    const pinned = stored({ state: "cc-no-start", params: { bot: "Scout" }, source: "pin" });
    expect(show(pinned).buttons[0]).toContain("Use Cloud desktop");
    fixture.advanced = true;
    expect(show(pinned).buttons[0]).toContain("Clear this conversation&#x27;s place");
  });

  it("gives a User no button that changes a setting, and says who can", () => {
    fixture.ownerOrAdmin = false;
    const { html, buttons } = show(stored(hours), vi.fn());
    expect(html).toContain("They come back on 1 November. Ask an Admin to change it.");
    expect(buttons).toHaveLength(0);
  });

  it("reads the Cloud Sandbox sign-up as My Cloud's on a desktop with a paid plan", () => {
    const needsKey: PlaceRow = { state: "cc-needs-key", params: { bot: "Scout" }, source: "works-on" };
    expect(show(stored(needsKey)).html).toContain("云端桌面尚未配置");
    expect(show(stored(needsKey)).buttons).toHaveLength(0);
    const seat = { server: "mac", plan: true, role: "admin", mode: "simple" } as const;
    expect(placeRowViewFor(needsKey, seat)).toMatchObject({
      state: "cc-on-my-cloud", line: "目前方案包含的云端桌面仅适用于 Cloud 上的机器人。", action: { id: "open-my-cloud" },
    });
    expect(placeRowViewFor(needsKey, { ...seat, server: "my-cloud" }).state).toBe("cc-needs-key");
  });
});

describe("the phone row", () => {
  // What iOS and Android (ChatPreferences failedTurnCause) do with a row: drop "error:" and show the rest; they never
  // read `place`.
  const phoneCause = (name: string) => name.startsWith("error:") ? name.slice("error:".length).trim() : null;

  it("carries the line and its action in words, whole, for every source", () => {
    const rows: Array<[PlaceRow, string]> = [
      [hours, "本月的 50 小时云端桌面时长已用完，将于 November 1 日恢复。 在套餐页面查看你的套餐。"],
      [{ state: "cc-unavailable", params: { bot: "Scout" }, source: "auto-pin" },
        "云端桌面目前无法启动，这不是你的操作导致的。 此对话已恢复为「自动」。 请重新发送消息。"],
      [{ state: "cc-unavailable", params: { bot: "Scout" }, source: "routine" },
        "云端桌面目前无法启动，这不是你的操作导致的。 更改这个例行任务的运行位置。"],
      [{ state: "cc-at-once", params: { bot: "Bo", plan: "Personal", max: 1, holders: ["Ada"] }, source: "works-on" },
        "你的 Personal 方案包含 1 台云端桌面，目前由Ada使用。"],
    ];
    for (const [place, words] of rows) {
      const tool = stored(place);
      const onPhone = JSON.parse(JSON.stringify(tool)) as { name: string };
      expect(phoneCause(onPhone.name)).toBe(words);
      expect(failedTurnCause(onPhone.name)).toBe(words);
    }
  });
});

describe("the computer panel's refused cloud desktop", () => {
  const TRIAL = "Your Pro free trial's 20 cloud computer hours are used up. Your full allowance starts with your first payment on 14 Nov.";
  it("reads the Admin's limit from the home's error body, and a free trial's words from an Admin that sends none", () => {
    const answered = (body: Record<string, unknown>) => Object.assign(new Error(String(body.error)), { status: 500, body });
    expect(panelCloudRefusal(answered({ error: "Words this app doesn't know.", cloudLimit: { reason: "at_once", plan: "Max", limit: 4, used: 4 } }), "Words this app doesn't know.", true))
      .toEqual({ state: "cc-at-once", params: { plan: "Max", max: 4 } });
    expect(panelCloudRefusal(answered({ error: TRIAL }), TRIAL, true)).toEqual({ state: "cc-no-hours", params: { trial: true } });
    expect(panelCloudRefusal(answered({ error: "Cloud computers are busy right now. Try again in a few minutes." }), "Cloud computers are busy right now. Try again in a few minutes.", true).state)
      .toBe("cc-unavailable");
  });
});
