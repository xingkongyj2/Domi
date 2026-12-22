import { createHash, randomUUID } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, rmdirSync } from "node:fs";
import { setImmediate } from "node:timers/promises";
import { basename, dirname, join } from "node:path";
import {
  MAX_NOTE_BYTES, MAX_NOTE_FOLDER_DEPTH, MAX_NOTE_TITLE_LENGTH, noteFolderKey, noteListingKeys, noteMarkdown, notePreview, splitNote, type NoteMatch,
  validNoteFolderName, validNoteFolderPath, validNoteTitle,
  type NoteDocument, type NoteFolderPath, type NoteListing, type NoteSummary,
} from "../../shared/notes.ts";
import { plainPreviewText } from "../../shared/plain-preview.ts";
import { IMAGE_MAX_BYTES } from "../attachments.ts";
import { sniffRaster } from "../generated-image.ts";
import { renameWithRetry, writeFileAtomic } from "../atomic.ts";

export const NOTE_ID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const TITLE_READ_BYTES = 4096;
const ORDER_FILE = ".order.json";
export const ORDER_LIMIT = 4 * 1024 * 1024;

function missing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}

function noteTitle(markdown: string): string {
  const note = splitNote(markdown);
  if (note.heading) return note.title.slice(0, MAX_NOTE_TITLE_LENGTH);
  for (const line of note.body.split(/\r?\n/)) {
    if (/^<(?:div align="(?:left|center|right)"|\/div)>$/.test(line)) continue;
    if (/^\s*(?:`{3,}|~{3,}|:{3,})/.test(line)) continue;
    if (/^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(line)) continue;
    const title = plainPreviewText(line).replace(/==(?=\S)(.*?\S)==/g, "$1");
    if (title) return title.slice(0, MAX_NOTE_TITLE_LENGTH);
  }
  return "";
}

function readOrder(directory: string): string[] | undefined {
  const file = readTextFile(join(directory, ORDER_FILE), ORDER_LIMIT);
  if (!file) return;
  try {
    const order: unknown = JSON.parse(file.markdown);
    if (Array.isArray(order) && order.every((key) => typeof key === "string")) return order;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
}

function writeOrder(directory: string, order: string[]) {
  const json = JSON.stringify(order);
  if (Buffer.byteLength(json) > ORDER_LIMIT) throw new Error("Note order is too large");
  writeFileAtomic(join(directory, ORDER_FILE), json, { mode: 0o600 });
}

function withOrderSlot<T>(directory: string, key: string, apply: () => T, previousKey?: string): T {
  const order = readOrder(directory);
  if (!order || previousKey === key) return apply();
  const next = order.filter((item) => item !== key);
  const position = previousKey ? next.indexOf(previousKey) : -1;
  if (position < 0) next.push(key);
  else next[position] = key;
  writeOrder(directory, next);
  try {
    return apply();
  } catch (error) {
    writeOrder(directory, order);
    throw error;
  }
}

function relocate(source: string, target: string, key?: string, previousKey?: string) {
  const existing = lstatSync(target, { throwIfNoEntry: false });
  if (existing) {
    const original = lstatSync(source);
    if (!original.isDirectory() || existing.dev !== original.dev || existing.ino !== original.ino) return "exists";
  }
  const move = () => renameWithRetry(source, target);
  if (key) withOrderSlot(dirname(target), key, move, previousKey);
  else move();
  return "ok";
}

function readTextFile(path: string, limit: number, preview = false) {
  const file = readBytes(path, limit, preview);
  if (!file) return null;
  const { bytes, ...metadata } = file;
  return { markdown: bytes.toString("utf8"), ...metadata };
}

function readBytes(path: string, limit: number, preview = false) {
  let fd: number | undefined;
  try {
    if (!lstatSync(path).isFile()) return null;
    fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
    const stat = fstatSync(fd);
    if (!stat.isFile() || (!preview && stat.size > limit)) return null;
    const bytes = Buffer.alloc(Math.min(stat.size, limit));
    let length = 0;
    while (length < bytes.length) {
      const count = readSync(fd, bytes, length, bytes.length - length, null);
      if (count === 0) break;
      length += count;
    }
    return { bytes: bytes.subarray(0, length), sizeBytes: stat.size, updatedAt: stat.mtimeMs,
      createdAt: stat.birthtimeMs > 0 ? stat.birthtimeMs : stat.mtimeMs };
  } catch (error) {
    if (missing(error) || (error as NodeJS.ErrnoException).code === "ELOOP") return null;
    throw error;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

export function createNotesStore(dataDir: string) {
  const root = join(dataDir, "notes");
  const created = join(root, ".created");
  const notePath = (directory: string, id: string) => join(directory, `${id}.md`);

  function isDirectory(path: string): boolean {
    try {
      return lstatSync(path).isDirectory();
    } catch (error) {
      if (missing(error)) return false;
      throw error;
    }
  }

  function existingDirectory(parts: NoteFolderPath, createRoot = false): string | null {
    if (!validNoteFolderPath(parts)) return null;
    if (createRoot) mkdirSync(root, { recursive: true, mode: 0o700 });
    if (!isDirectory(root)) return null;
    let directory = root;
    for (const part of parts) {
      directory = join(directory, part);
      if (!isDirectory(directory)) return null;
    }
    return directory;
  }

  function readNote(directory: string, id: string, preview = false) {
    const file = readTextFile(notePath(directory, id), preview ? TITLE_READ_BYTES : MAX_NOTE_BYTES, preview);
    if (!file || !isDirectory(created)) return file;
    const timestamp = Number(readTextFile(join(created, id), 32)?.markdown);
    if (Number.isFinite(timestamp) && timestamp > 0 && timestamp <= 8.64e15) file.createdAt = timestamp;
    return file;
  }

  function readFrom(directory: string, id: string): NoteDocument | null {
    const file = readNote(directory, id);
    return file && {
      id,
      title: noteTitle(file.markdown.slice(0, TITLE_READ_BYTES)),
      ...file,
      revision: createHash("sha256").update(file.markdown).digest("hex"),
    };
  }

  function write(directory: string, id: string, markdown: string, createdAt?: number): NoteDocument {
    if (createdAt !== undefined) {
      mkdirSync(created, { recursive: true, mode: 0o700 });
      if (!isDirectory(created)) throw new Error("Invalid note metadata directory");
      const path = join(created, id);
      if (!lstatSync(path, { throwIfNoEntry: false })) writeFileAtomic(path, String(createdAt), { mode: 0o600 });
    }
    writeFileAtomic(notePath(directory, id), markdown, { mode: 0o600 });
    const note = readFrom(directory, id);
    if (!note) throw new Error("Could not reopen the saved note");
    return note;
  }

  function trash(directory: string, name: string) {
    const trashRoot = join(directory, ".trash");
    mkdirSync(trashRoot, { recursive: true, mode: 0o700 });
    if (!isDirectory(trashRoot)) return null;
    const token = randomUUID();
    const slot = join(trashRoot, token);
    mkdirSync(slot, { mode: 0o700 });
    renameWithRetry(join(directory, name), join(slot, name));
    return { token };
  }

  function entries(directory: string, depth: number) {
    const folders: string[] = [];
    const ids: string[] = [];
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (depth < MAX_NOTE_FOLDER_DEPTH && entry.isDirectory() && validNoteFolderName(entry.name)) folders.push(entry.name);
      const id = entry.name.slice(0, -3);
      if (entry.isFile() && entry.name.endsWith(".md") && NOTE_ID.test(id)) ids.push(id);
    }
    return { folders, ids };
  }

  function summary(directory: string, id: string, preview: boolean): NoteSummary | undefined {
    const file = readNote(directory, id, true);
    if (!file) return;
    return { id, title: noteTitle(file.markdown), updatedAt: file.updatedAt, createdAt: file.createdAt, sizeBytes: file.sizeBytes,
      ...(preview && { preview: notePreview(file.markdown) }) };
  }

  function cover(parts: NoteFolderPath, name: string) {
    const directory = existingDirectory([...parts, name]);
    if (!directory) return { name, count: 0 };
    const { folders, ids } = entries(directory, parts.length + 1);
    const contained = new Set(ids);
    const id = readOrder(directory)?.find((key) => contained.has(key)) ?? ids[0];
    const { birthtimeMs } = lstatSync(directory);
    return { name, count: folders.length + ids.length, createdAt: birthtimeMs > 0 ? birthtimeMs : undefined,
      first: id ? summary(directory, id, true) : undefined };
  }

  async function search(query: string, cancelled: () => boolean, titles = false) {
    const matches: NoteMatch[] = [];
    const paths: NoteFolderPath[] = [[]];
    const needle = query.toLowerCase();
    while (paths.length && !cancelled()) {
      const folder = paths.pop()!;
      const directory = existingDirectory(folder);
      if (!directory) continue;
      const { ids, folders } = entries(directory, folder.length);
      for (const name of folders) paths.push([...folder, name]);
      for (const id of ids) {
        if (cancelled()) return matches;
        const current = existingDirectory(folder);
        if (!current) break;
        const file = readTextFile(notePath(current, id), titles ? TITLE_READ_BYTES : MAX_NOTE_BYTES, titles);
        if (file) {
          const title = noteTitle(file.markdown.slice(0, TITLE_READ_BYTES));
          const index = (titles ? title : file.markdown).toLowerCase().indexOf(needle);
          if (index >= 0) {
            const excerpt = file.markdown.slice(Math.max(0, index - 48), index + needle.length + 96);
            matches.push({ id, folder, title, updatedAt: file.updatedAt, excerpt });
            if (matches.length === 100) return matches;
          }
        }
        await setImmediate();
      }
      await setImmediate();
    }
    return matches;
  }

  function list(parts: NoteFolderPath = [], gallery = false): NoteListing | null {
    const directory = existingDirectory(parts);
    if (!directory) return parts.length === 0 ? { folders: [], notes: [] } : null;
    const { folders, ids } = entries(directory, parts.length);
    const notes: NoteSummary[] = [];
    for (const id of ids) {
      const note = summary(directory, id, gallery);
      if (note) notes.push(note);
    }
    folders.sort((a, b) => a.localeCompare(b));
    notes.sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
    const saved = readOrder(directory);
    const listing: NoteListing = { folders, notes };
    if (gallery) listing.covers = folders.map((name) => cover(parts, name));
    if (!saved) return listing;
    const remaining = new Set(noteListingKeys({ folders, notes }));
    const order = saved.filter((key) => remaining.delete(key));
    order.push(...remaining);
    return { ...listing, order };
  }

  const images = join(root, ".images");
  return {
    list, search,
    addImage(bytes: Buffer) {
      if (bytes.length > IMAGE_MAX_BYTES || !sniffRaster(bytes) || !existingDirectory([], true)) return null;
      mkdirSync(images, { recursive: true, mode: 0o700 });
      if (!isDirectory(images)) return null;
      const id = randomUUID();
      writeFileAtomic(join(images, id), bytes, { mode: 0o600 });
      return id;
    },
    image(id: string) {
      if (!NOTE_ID.test(id) || !existingDirectory([]) || !isDirectory(images)) return null;
      const bytes = readBytes(join(images, id), IMAGE_MAX_BYTES)?.bytes;
      const mime = bytes && sniffRaster(bytes);
      return bytes && mime ? { mime, bytes } : null;
    },
    reorder(parts: NoteFolderPath, order: string[], previous?: string[]) {
      const directory = existingDirectory(parts);
      if (!directory) return null;
      const listing = list(parts);
      if (!listing) return null;
      const keys = new Set(noteListingKeys(listing));
      if (keys.size !== order.length || !order.every((key) => keys.delete(key))) return "conflict";
      if (listing.order?.every((key, index) => key === order[index])) return "ok";
      if (JSON.stringify(listing.order) !== JSON.stringify(previous)) return "conflict";
      writeOrder(directory, order);
      return "ok";
    },
    createFolder(parts: NoteFolderPath, name: string): "created" | "exists" | null {
      if (parts.length >= MAX_NOTE_FOLDER_DEPTH || !validNoteFolderName(name)) return null;
      const directory = existingDirectory(parts, parts.length === 0);
      if (!directory) return null;
      try {
        withOrderSlot(directory, noteFolderKey(name), () => mkdirSync(join(directory, name), { mode: 0o700 }));
        return "created";
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "EEXIST") return "exists";
        throw error;
      }
    },
    renameFolder(parts: NoteFolderPath, name: string) {
      if (!parts.length || !validNoteFolderName(name)) return null;
      const source = existingDirectory(parts);
      return source ? relocate(source, join(dirname(source), name), noteFolderKey(name), noteFolderKey(basename(source))) : null;
    },
    deleteFolder(parts: NoteFolderPath) {
      if (!parts.length || !existingDirectory(parts)) return null;
      return trash(join(root, ...parts.slice(0, -1)), parts[parts.length - 1]!);
    },
    deleteNote(id: string, parts: NoteFolderPath) {
      const directory = NOTE_ID.test(id) ? existingDirectory(parts) : null;
      if (!directory || !lstatSync(notePath(directory, id), { throwIfNoEntry: false })?.isFile()) return null;
      return trash(directory, `${id}.md`);
    },
    restore(parts: NoteFolderPath, token: string) {
      const directory = NOTE_ID.test(token) ? existingDirectory(parts) : null;
      if (!directory) return null;
      const trashRoot = join(directory, ".trash");
      const slot = join(trashRoot, token);
      if (!isDirectory(trashRoot) || !isDirectory(slot)) return null;
      const entries = readdirSync(slot, { withFileTypes: true });
      const entry = entries[0];
      if (!entry || entries.length !== 1) return null;
      const folder = entry.isDirectory() && validNoteFolderName(entry.name) && parts.length < MAX_NOTE_FOLDER_DEPTH;
      const note = entry.isFile() && entry.name.endsWith(".md") && NOTE_ID.test(entry.name.slice(0, -3));
      if (!folder && !note) return null;
      const result = relocate(join(slot, entry.name), join(directory, entry.name));
      if (result === "ok") {
        try { rmdirSync(slot); } catch {}
      }
      return result;
    },
    create(markdown: string, parts: NoteFolderPath = []): NoteDocument | null {
      const directory = existingDirectory(parts, parts.length === 0);
      if (!directory) return null;
      const id = randomUUID();
      return withOrderSlot(directory, id, () => write(directory, id, markdown));
    },
    read(id: string, parts: NoteFolderPath = []): NoteDocument | null {
      const directory = NOTE_ID.test(id) ? existingDirectory(parts) : null;
      return directory ? readFrom(directory, id) : null;
    },
    move(id: string, parts: NoteFolderPath, destination: NoteFolderPath) {
      const directory = NOTE_ID.test(id) ? existingDirectory(parts) : null;
      const target = existingDirectory(destination);
      if (!directory || !target) return null;
      const note = readFrom(directory, id);
      if (!note || directory === target) return note;
      const result = relocate(notePath(directory, id), notePath(target, id), id);
      return result === "ok" ? note : result;
    },
    rename(id: string, parts: NoteFolderPath, title: string) {
      const directory = NOTE_ID.test(id) ? existingDirectory(parts) : null;
      if (!directory || !validNoteTitle(title)) return null;
      const note = readFrom(directory, id);
      if (!note || note.title === title.trim()) return note;
      const fields = splitNote(note.markdown);
      const markdown = noteMarkdown(fields, title, fields.body);
      if (Buffer.byteLength(markdown) > MAX_NOTE_BYTES) return "too-large";
      return write(directory, id, markdown, note.createdAt);
    },
    save(id: string, markdown: string, revision: string, parts: NoteFolderPath = []): NoteDocument | "conflict" | null {
      const directory = NOTE_ID.test(id) ? existingDirectory(parts) : null;
      if (!directory) return null;
      const current = readFrom(directory, id);
      if (!current || current.markdown === markdown) return current;
      if (current.revision !== revision) return "conflict";
      return write(directory, id, markdown, current.createdAt);
    },
  };
}
