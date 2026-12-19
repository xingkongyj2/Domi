import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { MediaEntry, MediaPatch, MediaWork } from "../../shared/media-library.ts";
import { writeFileAtomic } from "../atomic.ts";
import { mediaEntrySchema } from "./media-schema.ts";
import { MediaError, mediaTitleKey } from "./tmdb.ts";

const storedEntry = mediaEntrySchema.extend({ removedAt: z.int().optional() });
const storedLibrary = z.object({ entries: z.array(storedEntry) });
type StoredEntry = z.infer<typeof storedEntry>;
const undoWindow = 24 * 60 * 60_000;
const maxEntries = 2000;

function readFile(file: string) {
  try { return readFileSync(file, "utf8"); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

function publicEntry({ removedAt: _removedAt, ...entry }: StoredEntry): MediaEntry { return entry; }

function updated(entry: StoredEntry, patch: Partial<StoredEntry>): StoredEntry {
  return { ...entry, ...patch, updatedAt: Date.now(), revision: randomUUID() };
}

function watchFields(entry: MediaEntry, patch: MediaPatch) {
  if (patch.progress && entry.work.kind === "movie") throw new MediaError(400, "invalid", "Episode progress is available for series.");
  const status: MediaEntry["status"] = patch.status !== undefined ? patch.status : patch.progress && entry.status !== "watched" ? "watching" : entry.status;
  return {
    status,
    progress: patch.progress !== undefined ? patch.progress : entry.progress,
    pinned: patch.pinned ?? entry.pinned,
  };
}

function matchingEntry(entries: StoredEntry[], work: MediaWork) {
  const active = entries.filter((entry) => entry.removedAt === undefined && entry.work.kind === work.kind);
  const identified = work.tmdbId === null ? undefined : active.find((entry) => entry.work.tmdbId === work.tmdbId);
  if (identified) return identified;
  const keys = [work.title, ...(work.originalTitle ? [work.originalTitle] : [])].map(mediaTitleKey);
  const matches = active.filter(({ work: other }) => keys.some((key) => key === mediaTitleKey(other.title) || (other.originalTitle && key === mediaTitleKey(other.originalTitle)))
    && (other.tmdbId === null || work.tmdbId === null)
    && (other.year === null || work.year === null || other.year === work.year));
  return matches.length === 1 ? matches[0] : undefined;
}

export function createMediaStore(dataDir: string, changed: (botId: string) => void) {
  const directory = join(dataDir, "assistant-workspaces", "media");
  const credentials = join(dataDir, "assistant-workspace-credentials", "media");
  function files(botId: string) {
    if (!/^[\w-]{1,128}$/.test(botId)) throw new Error("Invalid workspace bot id");
    return { library: join(directory, botId + ".json"), token: join(credentials, botId + ".tmdb") };
  }

  function rows(botId: string): StoredEntry[] {
    const raw = readFile(files(botId).library);
    return raw === null ? [] : storedLibrary.parse(JSON.parse(raw)).entries;
  }

  function write(botId: string, entries: StoredEntry[]) {
    const remaining = entries.filter((entry) => entry.removedAt === undefined || entry.removedAt > Date.now() - undoWindow);
    if (remaining.length > maxEntries) throw new MediaError(413, "full", "This media library is full.");
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    writeFileAtomic(files(botId).library, JSON.stringify({ entries: remaining }), { mode: 0o600 });
    changed(botId);
  }

  return {
    entries(botId: string) {
      return rows(botId).filter((entry) => entry.removedAt === undefined).map(publicEntry)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
    },
    token(botId: string) { return readFile(files(botId).token); },
    setToken(botId: string, token: string | null) {
      const file = files(botId).token;
      if (token) {
        mkdirSync(credentials, { recursive: true, mode: 0o700 });
        writeFileAtomic(file, token, { mode: 0o600 });
      } else rmSync(file, { force: true });
      changed(botId);
    },
    discard(botId: string) {
      const { token, library } = files(botId);
      rmSync(token, { force: true });
      rmSync(library, { force: true });
    },
    record(botId: string, work: MediaWork, patch: MediaPatch, queried: boolean) {
      const entries = rows(botId);
      const previous = matchingEntry(entries, work);
      const entry = previous ?? {
        id: randomUUID(), revision: randomUUID(), lastQueriedAt: null, updatedAt: Date.now(),
        work, status: null, progress: null, pinned: false,
      };
      const next = updated(entry, {
        work: work.tmdbId === null && previous ? { ...previous.work, year: previous.work.year ?? work.year } : work,
        ...watchFields(entry, patch),
        lastQueriedAt: queried ? Date.now() : entry.lastQueriedAt,
      });
      write(botId, previous ? entries.map((row) => row === previous ? next : row) : [...entries, next]);
      return publicEntry(next);
    },
    change(botId: string, id: string, edit: (entry: StoredEntry) => Partial<StoredEntry>, revision?: string, restoring = false) {
      const entries = rows(botId);
      const current = entries.find((entry) => entry.id === id);
      if (!current || restoring !== (current.removedAt !== undefined)
        || (current.removedAt !== undefined && current.removedAt <= Date.now() - undoWindow)) {
        throw new MediaError(404, "missing", "This media record is no longer available.");
      }
      if (revision && revision !== current.revision) throw new MediaError(409, "conflict", "This record changed. Open the latest version first.");
      if (restoring && matchingEntry(entries, current.work)) throw new MediaError(409, "conflict", "This title already has a record.");
      const next = updated(current, edit(current));
      write(botId, entries.map((entry) => entry === current ? next : entry));
      return publicEntry(next);
    },
    patch(botId: string, id: string, patch: MediaPatch, revision?: string) {
      return this.change(botId, id, (current) => watchFields(current, patch), revision);
    },
  };
}
