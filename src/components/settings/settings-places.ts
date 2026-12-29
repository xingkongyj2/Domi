import type { SettingsPlace } from "../../../shared/settings-places.ts";
import { fullContext, pageById, SETTINGS_INDEX, SETTINGS_PAGES, type SettingsContext, type SettingsIndexEntry, type SettingsPage } from "./settings-index.ts";

const HOW_TO_OPEN = "点击侧边栏底部的「设置」打开设置。也可以按 ⌘,（Mac）或 Ctrl,（其他系统）。";

const ARROW = " → ";
const JUMPS: Record<NonNullable<SettingsIndexEntry["jump"]>, string> = {
  automations: "侧边栏 → 自动化",
  bot: "助手详情（点击对话顶部的助手名称）",
  shortcuts: "侧边栏底部的用户菜单 → 键盘快捷键",
};

const SEEN = { here: {}, elsewhere: { here: false }, browser: { desktop: false, here: false, home: false } } satisfies Record<string, Partial<SettingsContext>>;
const SEEN_ON: Record<string, string> = {
  here: "桌面应用的本机页面", "here,elsewhere": "桌面应用", "elsewhere,browser": "服务器页面", browser: "浏览器",
};
const KINDS: ReadonlyArray<{ only: string; ctx: Partial<SettingsContext> }> = [
  { only: "已开启技能库", ctx: { skills: true } },
];

function onlyOn(shows: (ctx: SettingsContext) => boolean): string | undefined {
  const seen = (Object.keys(SEEN) as Array<keyof typeof SEEN>).filter((name) => shows(fullContext(SEEN[name])));
  if (seen.length === 3) return undefined;
  if (seen.length) return SEEN_ON[seen.join(",")] ?? undefined;
  return KINDS.find(({ ctx }) => shows(fullContext(ctx)))?.only;
}

function fill(text: string): string {
  return text.replaceAll("{app}", "Domi").replaceAll("{place}", "这台电脑");
}

export function buildSettingsPlaces(labels: Readonly<Record<string, string>>): SettingsPlace[] {
  const label = (key: string) => {
    const text = labels[key];
    if (!text) throw new Error(`缺少中文标签 ${key}`);
    return fill(text);
  };
  const pagePath = (page: SettingsPage) => `设置${ARROW}${label(page.labelKey)}`;
  const places: SettingsPlace[] = [];
  for (const page of SETTINGS_PAGES) {
    const only = onlyOn(page.when);
    places.push({
      id: `page:${page.id}`, path: pagePath(page), words: page.synonyms,
      ...(only ? { only } : {}),
    });
  }
  for (const entry of SETTINGS_INDEX) {
    if (entry.jump) {
      places.push({ id: entry.id, path: JUMPS[entry.jump], words: [...new Set([label(entry.labelKey).toLowerCase(), ...(entry.synonyms ?? [])])] });
      continue;
    }
    const page = pageById(entry.page);
    const own = label(entry.labelKey);
    const section = entry.sectionKey && ![own, label(page.labelKey)].includes(label(entry.sectionKey)) ? label(entry.sectionKey) : null;
    const path = [pagePath(page), ...(section ? [section] : []), ...(own !== label(page.labelKey) ? [own] : [])].join(ARROW);
    const only = onlyOn((ctx) => page.when(ctx) && (entry.when?.(ctx) ?? true));
    places.push({
      id: entry.id, path, words: [...new Set([...(entry.topFor ?? []), ...(entry.synonyms ?? [])])],
      ...(only ? { only } : {}), ...(entry.note ? { note: entry.note } : {}),
    });
  }
  places.push(
    { id: "sidebar", path: "侧边栏", words: ["sidebar", "order", "pin", "group", "archive"] },
    { id: "show-helper", path: "侧边栏的助手菜单", words: [] },
    { id: "server-config", path: "自托管服务器配置", words: [] },
    { id: "tianshu-backdrop", path: "多米的聊天背景（app_settings）", words: [] },
    { id: "other-assistant-backdrop", path: "助手的聊天背景（app_settings）", words: [] },
  );
  return places;
}

export function settingsPlacesFile(labels: Readonly<Record<string, string>>): string {
  return [
    "/** A visible path in Settings. `only` limits the place to an app or environment.",
    " * `note` adds context to the path. */",
    "export interface SettingsPlace {",
    "  id: string;",
    "  path: string;",
    "  words: string[];",
    "  only?: string;",
    "  note?: string;",
    "}",
    "",
    `export const SETTINGS_HOW_TO_OPEN = ${JSON.stringify(HOW_TO_OPEN)};`,
    "",
    "export const SETTINGS_PLACES = [",
    ...buildSettingsPlaces(labels).map((place) => `  ${JSON.stringify(place)},`),
    "] as const satisfies readonly SettingsPlace[];",
    "",
    "export type SettingsPlaceId = (typeof SETTINGS_PLACES)[number][\"id\"];",
    "",
  ].join("\n");
}
