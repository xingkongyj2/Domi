// More preferences the app window keeps, or reaches through the desktop app's bridge, each applied with Undo on a card
// saying what it does. A window that can't apply one (a browser has no desktop bridge) refuses it.
import { ASSISTANT_BACKDROP_STYLES, type WindowPrefId } from "../../shared/app-settings.ts";
import { type SettingEntry, type WindowPref } from "./registry.ts";

const turn = (on: boolean, yes: string, no: string) => (on ? yes : no);

/** `read` is the window's last report of its preferences. */
export function windowEntries(windowPref: WindowPref, read: (id: WindowPrefId) => unknown): SettingEntry[] {
  /** Simple mode draws this one as if unset (unless `shown`), so a change while the window is on Simple would show nothing:
   * it is refused, and the bot never switches modes for it. */
  const advancedOnly = (label: string, shown = () => false) => () => (read("appearance.advanced") === false && !shown()
    ? `${label} shows only in Advanced mode and this app is on Simple, so nothing changed. Don't switch modes for it: tell the person in one line that it shows in Advanced mode, which they turn on with the switch at the bottom of Settings, then ask again.`
    : null);
  const flag = (id: Parameters<WindowPref>[0], label: string, help: string, where: Parameters<WindowPref>[3], synonyms: string[], yes: string, no: string, refusal?: () => string | null) =>
    windowPref(id, label, help, where, synonyms, "true or false", { says: (on: boolean) => turn(on, yes, no), ...(refusal ? { refusal } : {}) });
  return [
    flag("appearance.userBubbles", "Coloured messages", "Your own messages take the bot's colour.", "bubbles", ["bubbles", "message color", "my messages"],
      "Colour your messages with each bot's colour", "Show your messages in plain grey"),
    flag("appearance.showThreads", "Threads in the sidebar", "List each bot's conversations under it in the sidebar.", "layout", ["threads", "conversations", "sidebar"],
      "List each bot's threads in the sidebar", "Hide threads from the sidebar", advancedOnly("Threads in the sidebar")),
    windowPref("appearance.toolsLayout", "Sidebar tools layout", "How the sidebar shows its tools: rows, or a toolbar of icons.", "layout", ["tools layout", "toolbar", "rows"], "rows or toolbar",
      { says: (layout: "rows" | "toolbar") => (layout === "rows" ? "Show the sidebar's tools as rows" : "Show the sidebar's tools as a toolbar of icons"), refusal: advancedOnly("Sidebar tools layout") }),
    flag("appearance.pinnedCircles", "Pinned bots as circles", "Pinned bots show as a row of circles at the top of the sidebar.", "layout", ["pinned", "circles", "pins"],
      "Show pinned bots as circles", "Show pinned bots as rows", advancedOnly("Pinned bots as circles")),
    windowPref("appearance.pinnedPages", "Pinned pages", "Web pages pinned beside the chat. Send the full list; chat pages pinned from a conversation stay.", "layout",
      ["pinned panels", "pinned pages", "web panel", "side page"], 'a list of up to 6 {"name","url"} with http(s) addresses; an empty list unpins every web page',
      { says: (pages: Array<{ name: string; url: string }>) => (pages.length ? `Pin these pages beside the chat: ${pages.map((page) => `${page.name} (${page.url})`).join(", ")}` : "Unpin every web page beside the chat"),
        refusal: advancedOnly("Pinned pages", () => read("appearance.windowFrame") === true) }),
    flag("appearance.windowFrame", "Window frame", "Draw the system's own title bar around the window (desktop app; on Windows after a restart).", "layout", ["window frame", "title bar"],
      "Draw the system title bar around the window", "Draw the window without the system title bar"),
    windowPref("appearance.tianshuBackdrop", "Tianshu background animation", "Background animation shown on Tianshu's empty chat.", "tianshu-backdrop", ["tianshu background", "background animation", "backdrop", "wallpaper", "contours", "inkwash", "dotwave", "horizon"],
      ASSISTANT_BACKDROP_STYLES.join(", "),
      { says: (style: string) => `Set Tianshu's background animation to ${style}` }),
    windowPref("appearance.otherAssistantBackdrop", "Other assistants background animation", "Background animation shown on other assistants' empty chats.", "other-assistant-backdrop", ["assistant background", "other assistants background", "background animation", "backdrop", "wallpaper", "contours", "inkwash", "dotwave", "horizon"],
      ASSISTANT_BACKDROP_STYLES.join(", "),
      { says: (style: string) => `Set other assistants' background animation to ${style}` }),
    windowPref("general.followUp", "Follow-up while a bot works", "What sending does while a bot is busy: steer its current run, or queue the message.", "send-key", ["follow up", "steer", "queue"], "steer or queue",
      { says: (choice: "steer" | "queue") => (choice === "steer" ? "Send follow-ups into the bot's current run" : "Queue follow-ups until the bot's run ends") }),
    flag("general.finishedNotifications", "Notifications on this device", "A system notification when a bot finishes or needs you; turning it on asks the system first.", "notifications", ["notify", "system notifications", "desktop notifications"],
      "Show a system notification when a bot finishes or needs you", "Stop system notifications from bots"),
    flag("general.notificationFeed", "Notification feed", "Keep a feed of what bots did in the notifications panel.", "notifications", ["feed", "notification feed", "inbox"],
      "Keep a feed of bot updates", "Turn off the feed of bot updates"),
    flag("general.openAtLogin", "Open at login", "Start MausBot when you log in to this computer (desktop app).", "startup", ["startup", "launch", "login", "open at login"],
      "Open MausBot when you log in", "Don't open MausBot at login"),
    flag("remote.keepAwake", "Keep awake", "Keep this computer awake so scheduled routines can run on time; it holds the computer awake the hour before one is due, plugged in only.", "keep-awake", ["sleep", "awake", "overnight", "scheduled"],
      "Keep this computer awake for scheduled routines", "Let this computer sleep"),
  ];
}
