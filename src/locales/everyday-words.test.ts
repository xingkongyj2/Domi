import { describe, expect, it } from "vitest";

import zh from "./zh.json";

const catalog = zh as Record<string, string>;

const EVERYDAY_PREFIXES: Record<string, readonly string[]> = {
  "the chat and the composer": [
    "chat.", "composer.", "attach.", "toolStep.", "approval.", "question.", "signIn.", "limits.", "task.", "room.",
  ],
  "notifications and alerts": ["attention.", "notifications.", "error.", "readyBots.", "app.loading."],
  "the sidebar and the switcher": ["sidebar."],
  "the rail of Clouds and its ＋": ["rail."],
  "a place's color, in Settings": ["placeLook."],
  "the bot panel": [
    "botPanel.", "botApi.", "botSettings.simple.", "botAccess.tools.", "memory.learnFromRooms.", "memory.upkeep.",
  ],
  "the Screen panel and where a bot works": [
    "place.", "computer.tab.", "computer.simple.", "computer.phase.", "computer.cloud.", "computer.badge.", "computer.problem.",
    "computer.screen.", "vm.cloud.",
  ],
  "cloud features": [
    "cloudBuy.", "cloudSetup.",
    "cloudSignIn.", "cloudAdd.", "cloudHome.", "cloudAccount.", "lending.",
  ],
  "routines and automations": ["routines.", "automations."],
  "the team map": ["mapComputer.", "canvasComputers."],
  "Apps": ["apps.", "connectors."],
  "the Settings pages Simple mode shows": ["settings.section.", "settings.group.", "settings.mcpCalls."],
  "Settings's pages, its search and Devices": [
    "settings.page.", "settings.scope.", "settings.place.", "settings.glance.", "settings.overview.", "settings.search.", "phone.pair.", "phone.reach.",
    "devicesPage.",
  ],
  "the Usage page and its traces": ["trace.", "usage.page."],
};

const EVERYDAY_KEYS: Record<string, readonly string[]> = {
  "the Screen panel": [
    "computer.close", "computer.sleepTitle", "computer.capturingVm", "computer.capturingLocal", "computer.chooseCloudWake",
    "computer.chooseCloudOpen", "computer.chooseCloudManage", "computer.autoChooseCloudOpen", "computer.createVm", "computer.replaceVm",
    "computer.openVmSetup", "computer.confirm.replaceVm", "computer.err.emptyFrame", "computer.err.frameTimeout", "computer.err.noDesktopLink",
    "computer.err.vmNotReady", "computer.err.vmEngine", "computer.err.localEngine", "computer.err.vmOpenSettings", "computer.worksOnHint",
    "computer.worksOnHintCloudHome", "computer.linux.waylandAfter"],
  "the bot panel": [
    "botOverview.line.computer", "botOverview.line.privateWorkspace", "botOverview.preference.cloud", "botOverview.preference.vm",
    "botSettings.replyStyle.conversationalHint"],
  "adding and sharing a bot": ["newBot.presetKeeps", "template.neverShared", "template.arrives"],
  "signing in to an AI, the Cloud's own sign-in included": [
    "engineSetup.device.description", "engineSetup.device.security",
    "engineSetup.device.connectedAccount", "engineSetup.device.failed", "engineSetup.device.enableNote", "engineSetup.device.interrupted",
    "engineSetup.serverInstall", "engineSetup.serverUpdate", "engineSetup.serverInstalling", "engineSetup.sendRedirect",
    "engineSetup.invalidStatus", "engines.account.signInHint"],
  "the Settings pages Simple mode shows": [
    "settings.diagnostics.subtitle", "settings.diagnostics.elsewhere", "settings.import.appsSubtitle"],
};

type Word = { word: string; pattern: RegExp; say: string };

const INTERNAL_WORDS: readonly Word[] = [
  { word: "engine", pattern: /\bengines?\b/i, say: "AI" },
  { word: "instance", pattern: /\binstances?\b/i, say: "AI account" },
  // "Your own server" is the person's own word for a computer they run Domi on (the rail's ＋).
  { word: "server", pattern: /(?<!(?:Discord|Slack|MCP|own) )\bservers?\b/i, say: "the app, the Cloud when it is hosted, or your own server" },
  { word: "Composio", pattern: /composio/i, say: "connected apps" },
  { word: "Cloud computer", pattern: /\bcloud computers?\b/i, say: "cloud desktop" },
  { word: "VPS", pattern: /\bVPS\b/, say: "your own machine" },
  { word: "Local VM", pattern: /\bLocal VMs?\b/i, say: "private desktop" },
  { word: "workspace", pattern: /\bworkspaces?\b/i, say: "installation, or leave it out" },
];

const PENDING_WORDS: readonly Word[] = [
  { word: "This computer", pattern: /\bThis computer\b/, say: "this Mac or this PC" },
  { word: "My Cloud", pattern: /\bMy Cloud\b/, say: "the Cloud" },
  { word: "lent", pattern: /\b(?:lent|lends?|lending)\b/i, say: "shared, or let … use" },
];

const prefixes = Object.values(EVERYDAY_PREFIXES).flat();
const keys = Object.values(EVERYDAY_KEYS).flat();
const everyday = (key: string) => keys.includes(key) || prefixes.some((prefix) => key.startsWith(prefix));
const prose = (text: string) => text.replace(/mcp:SERVER:/g, "").replace(/\{\w+\}/g, "").replace(/`[^`]*`/g, "");
const wordsIn = (text: string, words: readonly Word[] = INTERNAL_WORDS) =>
  words.filter(({ pattern }) => pattern.test(prose(text))).map(({ word, say }) => `"${word}" (say ${say})`);

describe("everyday screens", () => {
  it("say what a person knows instead of the app's internal words", () => {
    const offending = Object.entries(catalog)
      .filter(([key]) => everyday(key))
      .flatMap(([key, text]) => wordsIn(text).map((what) => `${key}: ${what}`));
    expect(offending).toEqual([]);
  });

  it("list only keys and prefixes that exist", () => {
    const all = Object.keys(catalog);
    expect(keys.filter((key) => !Object.hasOwn(catalog, key))).toEqual([]);
    expect(prefixes.filter((prefix) => !all.some((key) => key.startsWith(prefix)))).toEqual([]);
  });

  it("catch each internal word, and let placeholders, commands, MCP servers and Discord or Slack servers through", () => {
    for (const bad of [
      "Switch to another engine", "Add an instance", "Restart the server", "Connect apps through Composio",
      "Start the cloud computer", "Self-hosted VPS", "Create Local VM", "Choose a workspace",
    ]) expect(wordsIn(bad), bad).not.toEqual([]);
    for (const good of [
      "Switch this bot to another AI", "Pick a Discord server", "Post in your Slack servers", "Copy to {server}", "Add your own server",
      "Run `domi server start`", "Open the Cloud", "Start the cloud desktop", "Your MCP servers", "Add MCP server", "Private desktop",
    ]) expect(wordsIn(good), good).toEqual([]);
  });

  for (const { word, pattern, say } of PENDING_WORDS) {
    const left = Object.entries(catalog).filter(([key, text]) => everyday(key) && pattern.test(prose(text))).length;
    it.todo(`"${word}" (say ${say}), still in ${left} everyday keys, once the screens that name it are rebuilt`);
  }
});
