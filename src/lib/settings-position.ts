const KEY = "domi.settingsPosition.v1";
const PAGE_IDS = [
  "ai", "assistants", "skillMarket", "bots", "data",
  "app", "general", "appearance", "publishedApps",
] as const;

export type SettingsPageId = typeof PAGE_IDS[number];

export const isSettingsPage = (id: string | null | undefined): id is SettingsPageId => PAGE_IDS.some((page) => page === id);

export function settingsTab(page: SettingsPageId, anchor: string | null) {
  if (page === "ai" && (anchor === "providers" || anchor === "cli-providers" || anchor === "api-providers")) return anchor;
}

type SettingsPosition = { page: SettingsPageId; scrollTop: number; tab?: ReturnType<typeof settingsTab> };

export function readSettingsPosition(): SettingsPosition | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved?.page === "features") return { page: "general", scrollTop: 0 };
    if (saved?.page === "transfer") return { page: "data", scrollTop: 0 };
    if (!isSettingsPage(saved?.page)) return null;
    const scrollTop = Number.isFinite(saved.scrollTop) && saved.scrollTop > 0 ? saved.scrollTop : 0;
    return { page: saved.page, scrollTop, tab: settingsTab(saved.page, saved.tab) };
  } catch {
    return null;
  }
}

export function rememberSettingsPosition({ page, scrollTop, tab }: SettingsPosition): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ page, scrollTop, tab }));
  } catch {
  }
}
