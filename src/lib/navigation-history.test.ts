import { describe, expect, it, vi } from "vitest";
import { initialState, reducer, type AppState, type Bot } from "@/state/store";
import { applyNavEntry, EMPTY_HISTORY, isNavEntryValid, recordHistory, snapshotFromApp, stepHistory } from "./navigation-history";

it("returns to to-dos from the inbox without opening the selected chat", () => {
  const state = reducer({ ...initialState, hydrated: true, settingsOpen: true }, { type: "showTodos" });
  expect(state).toMatchObject({ activeView: "todos", settingsOpen: false, forkPanel: null });
  const todos = snapshotFromApp({ state, inboxFullPage: false, inboxReading: null })!;
  expect(todos.key).toBe("todos");
  const dispatch = vi.fn();
  const closeInboxPage = vi.fn();
  applyNavEntry(todos.entry, { state, inboxOpen: true, dispatch, closeInboxPage });
  expect(closeInboxPage).toHaveBeenCalledOnce();
  expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "showTodos" });
});

it("reopens the media workspace by installed bot id and preserves the bot's conversation draft", () => {
  const bot = { id: "movie", name: "Renamed media assistant", marketAssistantId: "movie-finder" } as Bot;
  const other = { id: "other", name: "Renamed media assistant" } as Bot;
  const draft = { session: 1, botId: bot.id, held: [] };
  const start: AppState = { ...initialState, hydrated: true, bots: [bot, other], selectedId: bot.id, newChat: draft };
  expect(reducer(start, { type: "showAssistantWorkspace", botId: other.id })).toBe(start);
  const state = reducer(start, { type: "showAssistantWorkspace", botId: bot.id });
  expect(state.newChat).toBe(draft);
  const snapshot = snapshotFromApp({ state, inboxFullPage: false, inboxReading: null })!;
  expect(snapshot.entry).toEqual({ kind: "assistant-workspace", botId: bot.id });
  expect(isNavEntryValid(snapshot.entry, { ...state, bots: [{ ...bot, hidden: true }, other] })).toBe(false);
  const dispatch = vi.fn();
  applyNavEntry(snapshot.entry, { state, inboxOpen: false, dispatch, closeInboxPage: vi.fn() });
  expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "showAssistantWorkspace", botId: bot.id });
});

describe("settings navigation history", () => {
  const workspace = { state: { ...initialState, hydrated: true as const }, inboxFullPage: true, inboxReading: null };

  it("records settings pages and their section links over the home workspace", () => {
    const home = snapshotFromApp(workspace)!;
    const models = snapshotFromApp({ ...workspace, settings: { page: "ai" } })!;
    const appearance = snapshotFromApp({ ...workspace, settings: { page: "appearance", anchor: "look" } })!;
    const history = [home, models, appearance].reduce(recordHistory, EMPTY_HISTORY);

    const backToModels = stepHistory(history, -1, () => true)!;
    expect(backToModels.target.entry).toEqual({ kind: "settings", page: "ai" });
    expect(stepHistory(backToModels.nextHistory, -1, () => true)?.target).toEqual(home);
    expect(stepHistory(backToModels.nextHistory, 1, () => true)?.target).toEqual(appearance);
  });

  it("reopens the visited settings section without closing the workspace under it", () => {
    const dispatch = vi.fn();
    const closeInboxPage = vi.fn();
    applyNavEntry({ kind: "settings", page: "appearance", anchor: "look" }, {
      state: workspace.state, inboxOpen: true, dispatch, closeInboxPage,
    });
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "toggleAppSettings", open: true, section: "appearance", anchor: "look",
    });
    expect(closeInboxPage).not.toHaveBeenCalled();
  });
});
