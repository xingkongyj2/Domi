import { describe, expect, it } from "vitest";

import { placeChild, placeStoragePath, STORAGE_CATEGORIES, storageSegments, type Placement, type StorageScope } from "./disk-categories.ts";

/** Places a path the way the walk does: each segment from its parent's placement. */
function place(scope: StorageScope, path: string, directory = false): Placement {
  const segments = storageSegments(path);
  let placement: Placement = { category: scope === "data" ? "settings" : "other", final: false };
  segments.forEach((_, index) => { placement = placeChild(placement, scope, segments.slice(0, index + 1), index < segments.length - 1 || directory); });
  return placement;
}
const category = (scope: StorageScope, path: string, directory = false) => place(scope, path, directory).category;

describe("storage categories", () => {

  it("counts node_modules in work folders as packages, still the bot's, and leaves tool installs alone", () => {
    expect(place("data", "task-workspaces/bot1/thread1/app/node_modules/react/index.js")).toMatchObject({ category: "packages", botId: "bot1" });
    expect(place("data", "workspaces/bot1/node_modules/x")).toMatchObject({ category: "packages", botId: "bot1" });
    expect(category("home", "projects/node_modules/x")).toBe("packages");
    expect(category("data", "tools/npm/lib/node_modules/x")).toBe("engine_clis");
    expect(category("home", ".claude/local/node_modules/x")).toBe("engine_state");
  });

  it("names a bot folder's id only when it looks like an id, and names nothing else from the disk but OTHER_NAMES", () => {
    expect(place("data", "workspaces/bot_1-a/f").botId).toBe("bot_1-a");
    expect(place("data", "bots/bot1/data-tmp/x")).toMatchObject({ category: "temp", botId: "bot1" });
    expect(place("data", "workspaces/Ada's plans/f").botId).toBeUndefined();
    expect(place("data", "something-new/x").otherName).toBeUndefined();
    expect(place("home", "lost+found/x")).toMatchObject({ category: "other", otherName: "lost+found" });
    expect(place("home", "acme-merger/plan.md").otherName).toBeUndefined();
    expect(place("home", ".bash_history")).toMatchObject({ category: "other", otherName: ".bash_history" });
  });

  it("reads a Windows relative path the same way", () => {
    expect(storageSegments("task-workspaces\\bot1\\thread1\\a.txt")).toEqual(["task-workspaces", "bot1", "thread1", "a.txt"]);
    expect(storageSegments("./browser//profiles/abc/")).toEqual(["browser", "profiles", "abc"]);
    expect(category("data", "browser\\profiles\\abc\\Default\\Cache\\f")).toBe("browser_cache");
  });

  it("tells a first-level file from a folder of the same name", () => {
    expect(placeStoragePath("data", ["logs"], false).category).toBe("settings");
    expect(placeStoragePath("data", ["logs"], true).category).toBe("logs");
  });

  it("pins every category's class: only caches, downloads and scratch space are rebuildable", () => {
    expect(STORAGE_CATEGORIES).toEqual({
      conversations: "precious", settings: "precious", engine_state: "precious", browser_profiles: "precious",
      bot_files: "work", attachments: "work", synced: "work", backups: "work", trash: "work", other: "work", logs: "work",
      browser_cache: "rebuildable", browser_engines: "rebuildable", engine_clis: "rebuildable", packages: "rebuildable", caches: "rebuildable", temp: "rebuildable",
    });
  });
});
