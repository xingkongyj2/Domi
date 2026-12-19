import fs from "node:fs";
import path from "node:path";
import skinOverlay from "./skin-overlay.cjs";
import { accountFullName } from "./system-name.mjs";

const { isKnownSkin } = skinOverlay;

export { DESKTOP_PORTS } from "./desktop-ports.mjs";

/** Security: a write that fails (a full disk, a kill mid-write) leaves the last whole record.
 * A file another tool saved with a byte-order mark (Notepad on Windows) still reads. */
export function jsonFile(file, files = fs) {
  return {
    read: () => JSON.parse(files.readFileSync(file, "utf8").replace(/^\uFEFF/, "")),
    write: value => {
      const temporary = `${file}.${process.pid}.tmp`;
      try {
        files.writeFileSync(temporary, JSON.stringify(value), { mode: 0o600 });
        files.renameSync(temporary, file);
      } catch (error) {
        try { files.rmSync(temporary, { force: true }); } catch {}
        throw error;
      }
    },
  };
}

function parse(raw) {
  const record = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  return {
    ...(typeof record.skin === "string" && isKnownSkin(record.skin) ? { skin: record.skin } : {}),
    ...(typeof record.railHidden === "boolean" ? { railHidden: record.railHidden } : {}),
    ...(typeof record.windowFrame === "boolean" ? { windowFrame: record.windowFrame } : {}),
  };
}

export function desktopPrefsForApp(app) {
  return createDesktopPrefs(jsonFile(path.join(app.getPath("userData"), "desktop-prefs.json")));
}

/** A record that cannot be written is still kept for this launch. */
export function createDesktopPrefs({ read, write }) {
  let record = null;
  const current = () => {
    if (record) return record;
    let raw = null;
    try { raw = read(); } catch {}
    return (record = parse(raw));
  };
  const save = next => { record = next; try { write(next); } catch {} };
  return {
    /** null until a skin is painted by the renderer. */
    skin: () => current().skin ?? null,
    setSkin(skin) {
      if (typeof skin !== "string" || !isKnownSkin(skin)) return false;
      if (current().skin !== skin) save({ ...current(), skin });
      return true;
    },
    /** The window's rail of places is shown until the person hides it. */
    railHidden: () => current().railHidden === true,
    setRailHidden(hidden) {
      const railHidden = hidden === true;
      if ((current().railHidden === true) !== railHidden) save({ ...current(), railHidden });
    },
    /** Off by default so sidebar and content run to the top edge of the window. */
    windowFrame: () => current().windowFrame === true,
    setWindowFrame(on) {
      const windowFrame = on === true;
      if ((current().windowFrame === true) !== windowFrame) save({ ...current(), windowFrame });
    },
    reset() {
      record = {};
    },
  };
}

/**
 * `page(event)`: "local" for this computer's page, "server" for another saved server open in this desktop's window,
 * null for anything else.
 */
export function registerDesktopPrefs({ prefs: given, ipcMain, read, write, page, frame = null, systemName = accountFullName }) {
  let prefs = given ?? null;
  const store = () => prefs ??= createDesktopPrefs({ read, write });
  const from = (channel, pages, handler) => (event, ...args) => {
    const asking = page(event);
    if (!pages.includes(asking)) throw new Error(`${channel} is only available in this app's window`);
    return handler(asking, ...args);
  };
  const ANY = ["local", "server"];
  // A first run's default name for the profile: this computer's own page only, never a server's.
  ipcMain.handle("desktop-profile:system-name", from("desktop-profile:system-name", ["local"], () => systemName()));
  // Every page of this desktop's window reads and sets the frame; a server's page sets it only from the person's click,
  // which the preload checks.
  const frameState = () => ({ on: store().windowFrame(), restart: Boolean(frame?.restarts) && frame.made() !== null && frame.made() !== store().windowFrame() });
  ipcMain.handle("window-frame:state", from("window-frame:state", ANY, () => frameState()));
  ipcMain.handle("window-frame:set", from("window-frame:set", ANY, (_, on) => {
    store().setWindowFrame(on === true);
    try { frame?.changed(); } catch {}
    return frameState();
  }));
}
