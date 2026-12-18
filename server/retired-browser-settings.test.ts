import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

import { DATA_DIR } from "./config.ts";
import { Store } from "./store.ts";

it("loads old browser-only bots with computer access off", () => {
  const selection = () => ({ instanceId: "claude", model: "claude-sonnet-5" });
  const store = new Store(selection);
  const bot = store.createBot({ name: "Legacy bot" });
  const task = store.createTask(bot.id, "Legacy task");
  const file = join(DATA_DIR, "bots.json");
  const records = JSON.parse(readFileSync(file, "utf8"));
  const record = records.find((record: { id: string }) => record.id === bot.id);
  Object.assign(record, { computer: "browser", browser: true, browserProfile: "old", recordBrowserSteps: true });
  const legacyTask = record.tasks.find((row: { threadId: string }) => row.threadId === task?.threadId);
  Object.assign(legacyTask, { surface: "browser", surfaceSource: "user" });
  writeFileSync(file, JSON.stringify(records));

  const loaded = new Store(selection);
  expect(loaded.bot(bot.id)).toMatchObject({ name: "Legacy bot", computer: "off" });
  expect(loaded.taskByThread(bot.id, task!.threadId)?.surface).toBeUndefined();
  for (const field of ["browser", "browserProfile", "recordBrowserSteps"]) {
    expect(loaded.bot(bot.id)).not.toHaveProperty(field);
    expect(JSON.parse(readFileSync(file, "utf8")).find((record: { id: string }) => record.id === bot.id)).not.toHaveProperty(field);
  }
});
