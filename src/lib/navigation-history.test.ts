import { describe, expect, it, vi } from "vitest";
import { initialState } from "@/state/store";
import { applyNavEntry, EMPTY_HISTORY, recordHistory, snapshotFromApp, stepHistory } from "./navigation-history";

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
