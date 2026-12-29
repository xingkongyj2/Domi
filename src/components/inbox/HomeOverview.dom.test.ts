// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const weatherMock = vi.hoisted(() => ({
  city: null as null | { id: number; name: string; latitude: number; longitude: number },
  forecast: null as null | {
    today: string;
    current: { temperature: number; code: number; night: boolean };
    days: Array<{ date: string; code: number; low: number; high: number }>;
  },
}));

vi.mock("@/lib/home-weather", () => ({
  readWeatherCity: () => weatherMock.city,
  saveWeatherCity: (next: typeof weatherMock.city) => { weatherMock.city = next; },
  searchWeatherCities: vi.fn(async () => []),
  loadHomeWeather: vi.fn(async () => {
    if (!weatherMock.forecast) throw new Error("no forecast");
    return weatherMock.forecast;
  }),
}));

vi.mock("../../state/api", () => ({
  api: vi.fn(async () => ({ messages: [] })),
}));

import { t } from "@/lib/i18n";
import type { Routine } from "@/lib/routines";
import { initialState, StoreContext, type AppState, type Bot } from "@/state/store";
import { HomeOverview } from "./HomeOverview";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
const dispatch = vi.fn();
const NOW = new Date("2026-12-19T09:30:00").getTime();

async function mountOverview(statePatch: Partial<AppState> = {}, entries: never[] = [], rows: never[] = []) {
  await act(async () => {
    root.render(
      createElement(
        StoreContext.Provider,
        {
          value: {
            state: { ...initialState, ...statePatch } as AppState,
            dispatch,
            flushBotPatches: vi.fn(),
            refreshInstances: vi.fn(),
            refreshModels: vi.fn(),
          } as never,
        },
        createElement(HomeOverview, {
          now: NOW,
          entries,
          rows,
          onJump: vi.fn(),
          onOpen: vi.fn(),
        }),
      ),
    );
  });
}

beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  dispatch.mockClear();
  weatherMock.city = { id: 1, name: "Beijing", latitude: 39.9, longitude: 116.4 };
  weatherMock.forecast = {
    today: "2026-12-19",
    current: { temperature: 18.4, code: 0, night: false },
    days: [
      { date: "2026-12-19", code: 0, low: 10, high: 20 },
      { date: "2026-12-20", code: 63, low: 7, high: 13 },
      { date: "2026-12-21", code: 73, low: -5, high: 1 },
    ],
  };
});

afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
});

describe("HomeOverview Golden Bento dashboard", () => {
  it("renders the greeting card with Domi sprout mark, weather card reacting to forecast date changes, and upcoming automations", async () => {
    const routine = {
      id: "r1",
      botId: "domi",
      name: "Morning briefing",
      enabled: true,
      nextRunAt: NOW + 60 * 60_000,
    } as unknown as Routine;
    const domi = { id: "domi", name: "Domi", color: "green", threadId: "t-domi" } as unknown as Bot;

    await mountOverview({
      config: { profile: { name: "Alex" } } as AppState["config"],
      bots: [domi],
      routines: [routine],
    });
    await act(async () => { await Promise.resolve(); });

    const greeting = document.querySelector("[data-home-greeting]")!;
    expect(greeting.querySelector("[data-sidebar-brand-icon]")).not.toBeNull();
    expect(greeting.textContent).toContain("Alex");
    expect(greeting.querySelector("h1")?.textContent).toContain("Alex");
    expect(greeting.className).toContain("@3xl:col-span-4");

    const weather = document.querySelector<HTMLElement>("[data-home-weather]")!;
    expect(weather.dataset.homeWeather).toBe("clear");
    expect(weather.querySelector(".home-weather-sun-orb")).not.toBeNull();

    const dateInput = weather.querySelector<HTMLInputElement>('input[type="date"]')!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(dateInput, "2026-12-20");
      dateInput.dispatchEvent(new Event("input", { bubbles: true }));
      dateInput.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(weather.dataset.homeWeather).toBe("rain");
    expect(weather.querySelectorAll(".home-weather-raindrop").length).toBeGreaterThan(0);

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(dateInput, "2026-12-21");
      dateInput.dispatchEvent(new Event("input", { bubbles: true }));
      dateInput.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(weather.dataset.homeWeather).toBe("snow");
    expect(weather.querySelectorAll(".home-weather-snowflake").length).toBeGreaterThan(0);

    const automations = document.querySelector("[data-home-automations]")!;
    expect(automations.textContent).toContain("Morning briefing");
    expect(automations.className).toContain("@3xl:col-span-4");
  });

  it("renders full-bleed movie backdrop, last search badge, continue watching action, and balanced Golden Bento spans", async () => {
    const movieBot = {
      id: "movie-bot",
      marketAssistantId: "movie-finder",
      name: t("assistantMarket.items.movieFinder.name"),
      color: "purple",
      threadId: "t-movie",
      messages: [
        { id: "m1", role: "user", kind: "text", text: "漫长的季节 4K", at: NOW - 20_000 },
        {
          id: "m2",
          role: "bot",
          kind: "widget",
          at: NOW - 10_000,
          widget: {
            root: {
              type: "Card",
              title: "漫长的季节",
              meta: "第 6 集 · 已看 38 分钟",
              children: [
                { type: "Image", src: "https://image.tmdb.org/t/p/w780/poster_abc.jpg" },
                { type: "Button", label: "接着看", action: { type: "open_url", url: "https://example.com/watch" } },
              ],
            },
          },
        },
      ],
    } as unknown as Bot;

    const assistantBots = ["meal", "habit", "docs", "files"].map((id) => ({
      id,
      name: `Bot ${id}`,
      title: `Role ${id}`,
      color: "blue",
      threadId: `t-${id}`,
      messages: [{ id: `reply-${id}`, role: "bot", kind: "text", text: `Summary from ${id}`, at: NOW }],
    })) as unknown as Bot[];

    const entries = assistantBots.map((bot, idx) => ({
      kind: "bot" as const,
      botId: bot.id,
      botName: bot.name,
      task: { threadId: bot.threadId, title: bot.name, createdAt: NOW - idx * 1000, updatedAt: NOW - idx * 1000 },
    }));

    await mountOverview({ bots: [movieBot, ...assistantBots] }, entries as never);
    await act(async () => { await Promise.resolve(); });

    const movieCard = document.querySelector<HTMLElement>("[data-home-movie]")!;
    expect(movieCard.dataset.homeMovieArt).toBe("true");
    expect(movieCard.querySelector("img.home-movie-art")?.getAttribute("src")).toBe("https://image.tmdb.org/t/p/w780/poster_abc.jpg");
    expect(movieCard.textContent).toContain("漫长的季节");
    expect(movieCard.textContent).toContain("漫长的季节 4K");
    expect(movieCard.className).toContain("@3xl:col-span-7");

    const assistantCards = [...document.querySelectorAll<HTMLElement>("[data-home-assistant]")];
    expect(assistantCards).toHaveLength(4);
    expect(assistantCards[0]!.className).toContain("@3xl:col-span-5");
    expect(assistantCards[1]!.className).toContain("@3xl:col-span-4");
    expect(assistantCards[2]!.className).toContain("@3xl:col-span-4");
    expect(assistantCards[3]!.className).toContain("@3xl:col-span-4");
  });

  it("fills empty slots with interactive sample cards and toggles sample preview cleanly", async () => {
    weatherMock.city = null;
    weatherMock.forecast = null;
    localStorage.removeItem("domi-home-sample-preview");

    await mountOverview({ bots: [], routines: [] });
    await act(async () => { await Promise.resolve(); });

    const weather = document.querySelector<HTMLElement>("[data-home-weather]")!;
    expect(weather.dataset.homeWeather).toBe("clear");
    expect(document.querySelectorAll("[data-home-sample-assistant]")).toHaveLength(4);
    expect(document.querySelector<HTMLElement>("[data-home-movie]")?.dataset.homeMovieArt).toBe("true");
    expect(document.querySelector<HTMLElement>("[data-home-automations]")?.dataset.homeSample).toBe("true");

    const toggle = document.querySelector<HTMLButtonElement>("[data-home-sample-toggle]")!;
    await act(async () => { toggle.click(); });
    expect(document.querySelectorAll("[data-home-sample-assistant]")).toHaveLength(0);
    expect(document.querySelector<HTMLElement>("[data-home-movie]")?.dataset.homeMovieArt).toBe("false");
  });
});
