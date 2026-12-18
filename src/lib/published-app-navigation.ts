import type { Action } from "@/state/store";

const APP_PREFIX = "local-app:";

export function openPublishedApp(id: string): Action {
  return { type: "toggleAppSettings", open: true, section: "publishedApps", anchor: APP_PREFIX + id };
}

export function publishedAppId(anchor: string | null): string | null {
  return anchor?.startsWith(APP_PREFIX) ? anchor.slice(APP_PREFIX.length) || null : null;
}
