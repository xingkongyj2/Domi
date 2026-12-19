import assert from "node:assert/strict";
import test from "node:test";
import { createDesktopPrefs, registerDesktopPrefs } from "./desktop-prefs.mjs";
import environments from "./environments.cjs";

test("an old English preference cannot change native settings or menu words", () => {
  let record = { language: "en", skin: "midnight", windowFrame: true };
  const prefs = createDesktopPrefs({ read: () => record, write: (value) => { record = value; } });
  const channels = [];
  const register = (channel) => channels.push(channel);
  registerDesktopPrefs({ prefs, ipcMain: { handle: register, on: register }, page: () => "local" });

  assert.equal(channels.some((channel) => channel.startsWith("desktop-language:")), false);
  assert.equal(prefs.skin(), "midnight");
  assert.equal(prefs.windowFrame(), true);
  prefs.setRailHidden(true);
  assert.deepEqual(record, { skin: "midnight", railHidden: true, windowFrame: true });

  const items = environments.workspaceMenuTemplate({ environments: [] }, { onSwitch() {}, onConnect() {} });
  assert.equal(items[0].label, "这台电脑");
  assert.equal(items.find((item) => item.id === "workspace-connect").label, "连接到另一台电脑…");
});
