import { readFileSync } from "node:fs";

import { expect, it } from "vitest";

import en from "./en.json";
import zh from "./zh.json";

it("English copy says Organization and installation, not Organisation or workspace", () => {
  const offending = Object.entries(en)
    .filter(([, value]) => /organis/i.test(value) || /(?<!Slack )\bworkspaces?\b/i.test(value))
    .map(([key]) => key);
  expect(offending).toEqual([]);
});

it("uses 群聊 consistently across navigation, mentions, settings and server messages", () => {
  const offending = (Object.keys(zh) as Array<keyof typeof zh>).filter((key) =>
    /工作(?:空间|区)/.test(zh[key]) || (/\bgroup chats?\b/i.test(en[key]) && !zh[key].includes("群聊")),
  );
  expect(offending).toEqual([]);
  for (const key of ["sidebar.section.channels", "palette.groups", "composer.mention.channel", "server.teammates.room"] as const) {
    expect(zh[key], key).toBe("群聊");
  }
  expect(zh["room.panel.instructions"]).toBe("群聊说明");
  expect(zh["room.bulletin.label"]).toBe(zh["room.panel.instructions"]);
});

// Identifiers, IPC channels and error codes keep "workspace", so the guard names retired phrases, not the word.
const HARDCODED = [
  "electron/environments.cjs", "electron/main.mjs", "electron/startup-screen.mjs", "electron/data-reset.mjs",
  "src/components/Sidebar.tsx", "src/components/SidebarNewRoomPanel.tsx", "src/components/CreateHubModal.tsx",
  "src/components/CommandPalette.tsx", "src/components/HomeRecentSessions.tsx", "src/components/room-panel/RoomPanel.tsx",
  "src/components/inbox/InboxWorkbench.tsx", "src/components/bot-settings/AccessSection.tsx",
  "src/components/WorkspaceBackupSettings.tsx", "src/components/DataResetSettings.tsx",
];
const RETIRED = [
  "Another workspace operation", "Workspace instructions",
  "hosted workspace", "Switch workspace", "Could not open workspaces", "Your workspaces", "Workspace address", "Connect workspace",
  "load saved workspaces", "Saved workspaces", "Loading workspaces", "Switching workspaces", "workspace connection", "update workspaces",
  "HTTPS workspace address", "Workspace sign-in", "workspace pairing", "another workspace", "for this workspace", "with this workspace",
  "Connected workspaces", "Workspace controls", "`Workspace: ", "Workspace response", "Workspace request", "The selected workspace",
  "this workspace’s bots", "Bots from this workspace", "This workspace is no longer",
  "local workspace", "Local workspace", "workspace replacement", "Your workspace has", "The workspace changed", "The workspace could not",
  "entire workspace", "encrypted workspace backup", "when the workspace is", "Workspace default", "shared by the workspace", "workspace administrators",
  "Private bot workspace", "durable workspace", "Local VM workspace", "two-desktop workspace", "desktop workspace bridge",
  "desktop workspace belongs", "desktop workspace is available", "The workspace stayed open",
  "Organisation sign-in", "organisation sign-in", "your organisation", "an organisation", "organisation's Admin", "organisation connection",
];

it("hardcoded copy does not bring back the retired workspace and Organisation phrases", () => {
  const offending = HARDCODED.flatMap((file) => {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    return RETIRED.filter((phrase) => source.includes(phrase)).map((phrase) => `${file}: ${phrase}`);
  });
  expect(offending).toEqual([]);
});

it("English welcome flow copy has no em dashes", () => {
  const offending = Object.entries(en)
    .filter(([key, value]) => key.startsWith("onboarding.") && value.includes("—"))
    .map(([key]) => key);
  expect(offending).toEqual([]);
});
