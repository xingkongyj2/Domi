import { publicBrowserUrl } from "./ego-browser.ts";

export const MEDIA_KINDS = ["movie", "tv"] as const;
export const MEDIA_STATUSES = ["watchlist", "watching", "watched"] as const;
export const PANHUNT_DRIVES = {
  aliyun: "阿里", quark: "夸克", baidu: "百度", xunlei: "迅雷", uc: "UC", tianyi: "天翼",
  "115": "115", "123": "123", guangya: "光鸭", mobile: "移动", others: "其他",
} as const;
export type PanHuntDrive = keyof typeof PANHUNT_DRIVES;
export const PANHUNT_DRIVE_TYPES = Object.keys(PANHUNT_DRIVES) as PanHuntDrive[];
export const MEDIA_LIBRARY_TOOL = "media_library";
export const MEDIA_LIBRARY_MODULE = "/api/modules/media-resource-search";
export const MEDIA_LIBRARY_INTERNAL = "/api/internal/assistant-workspaces/media";

export type MediaKind = typeof MEDIA_KINDS[number];
export type MediaStatus = typeof MEDIA_STATUSES[number];

export interface MediaRef {
  kind: MediaKind;
  id: number;
}

export interface MediaEpisode {
  season: number;
  episode: number;
  airDate: string | null;
}

export interface MediaProgress {
  season: number;
  episode: number;
}

export interface MediaWork {
  title: string;
  originalTitle?: string;
  genres?: number[];
  rating?: number;
  kind: MediaKind;
  year: number | null;
  tmdbId: number | null;
  overview: string;
  poster: string | null;
  backdrop: string | null;
  totalEpisodes: number | null;
  lastEpisode: MediaEpisode | null;
  nextEpisode: MediaEpisode | null;
}

/** User-owned fields are preserved when metadata is refreshed. A null status means the user has only searched for the work. */
export interface MediaEntry {
  id: string;
  revision: string;
  demo?: true;
  work: MediaWork;
  status: MediaStatus | null;
  progress: MediaProgress | null;
  pinned: boolean;
  lastQueriedAt: number | null;
  updatedAt: number;
}

export interface MediaPatch {
  status?: MediaStatus | null;
  progress?: MediaProgress | null;
  pinned?: boolean;
}

export interface MediaLibrarySnapshot {
  entries: MediaEntry[];
}

export type MediaCommand =
  | { action: "list"; query?: string; status?: MediaStatus | "queried" }
  | { action: "search"; query: string; kind?: MediaKind; year?: number; language?: string }
  | { action: "resources"; query: string; driveType?: PanHuntDrive }
  | { action: "check_pages"; urls: string[]; episode?: number }
  | { action: "browser_status" }
  | { action: "lookup"; ref: MediaRef; language?: string }
  | { action: "refresh"; id: string; language?: string }
  | { action: "images"; ref: MediaRef }
  | { action: "clearDemo" }
  | { action: "record"; title: string; kind: MediaKind; year?: number; patch: MediaPatch }
  | { action: "update"; id: string; patch: MediaPatch; revision?: string }
  | { action: "remove" | "restore"; id: string; revision: string };

export interface MediaSearchResult {
  matches: MediaWork[];
  recorded: MediaEntry | null;
}

export interface MediaResource {
  title: string;
  url: string;
  provider: string;
  accessCode?: string;
  shareStatus?: "present" | "unconfirmed";
  shareNote?: string;
}

export type MediaResourceSection =
  | { status: "ready"; items: MediaResource[]; filteredInvalid?: number; reportedTotal?: number; countsByDrive?: Record<string, number> }
  | { status: "rateLimited" }
  | { status: "unavailable"; reason: "network"; networkCode?: string }
  | { status: "unavailable"; reason?: "timeout" | "response" }
  | { status: "unavailable"; reason: "http"; httpStatus: number };

export interface MediaResourceResults {
  online: MediaResourceSection;
  drives: MediaResourceSection;
}

export function mediaResourceUrl(value: unknown): URL | null {
  const url = publicBrowserUrl(value);
  return url && !/^[\d.]+$/.test(url.hostname) ? url : null;
}

export function mediaArtwork(path: string | null, size: "w342" | "w780" | "w1280" | "original"): string | null {
  return path && /^\/[\w-]+\.(?:jpg|jpeg|png|webp)$/i.test(path)
    ? `https://image.tmdb.org/t/p/${size}${path}`
    : null;
}

export interface MediaImage {
  path: string;
  width: number;
  height: number;
  language: string | null;
}

export interface MediaImages {
  posters: MediaImage[];
  backdrops: MediaImage[];
}
