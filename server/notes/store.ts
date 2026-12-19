import { createHash, randomUUID } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readdirSync, readSync } from "node:fs";
import { join } from "node:path";
import { MAX_NOTE_BYTES, type NoteDocument, type NoteSummary } from "../../shared/notes.ts";
import { plainPreviewText } from "../../shared/plain-preview.ts";
import { writeFileAtomic } from "../atomic.ts";

export const NOTE_ID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const TITLE_READ_BYTES = 4096;

function missing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}

function noteTitle(markdown: string): string {
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*(?:`{3,}|~{3,}|:{3,})/.test(line)) continue;
    if (/^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(line)) continue;
    const title = plainPreviewText(line).replace(/==(?=\S)(.*?\S)==/g, "$1");
    if (title) return title.slice(0, 160);
  }
  return "";
}

function readNote(path: string, limit: number, preview = false) {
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
    return { markdown: bytes.toString("utf8", 0, length), updatedAt: stat.mtimeMs };
  } catch (error) {
    if (missing(error) || (error as NodeJS.ErrnoException).code === "ELOOP") return null;
    throw error;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

export function createNotesStore(dataDir: string) {
  const folder = join(dataDir, "notes");
  const notePath = (id: string) => join(folder, `${id}.md`);

  function folderReady(create = false): boolean {
    if (create) mkdirSync(folder, { recursive: true, mode: 0o700 });
    try {
      if (!lstatSync(folder).isDirectory()) throw new Error("Notes folder must be a directory");
      return true;
    } catch (error) {
      if (!create && missing(error)) return false;
      throw error;
    }
  }

  function read(id: string): NoteDocument | null {
    if (!NOTE_ID.test(id) || !folderReady()) return null;
    const file = readNote(notePath(id), MAX_NOTE_BYTES);
    return file && {
      id,
      title: noteTitle(file.markdown.slice(0, TITLE_READ_BYTES)),
      ...file,
      revision: createHash("sha256").update(file.markdown).digest("hex"),
    };
  }

  function write(id: string, markdown: string): NoteDocument {
    writeFileAtomic(notePath(id), markdown, { mode: 0o600 });
    const note = read(id);
    if (!note) throw new Error("Could not reopen the saved note");
    return note;
  }

  return {
    list(): NoteSummary[] {
      if (!folderReady()) return [];
      const notes: NoteSummary[] = [];
      for (const entry of readdirSync(folder, { withFileTypes: true })) {
        const id = entry.name.slice(0, -3);
        if (!entry.isFile() || !entry.name.endsWith(".md") || !NOTE_ID.test(id)) continue;
        const file = readNote(notePath(id), TITLE_READ_BYTES, true);
        if (file) notes.push({ id, title: noteTitle(file.markdown), updatedAt: file.updatedAt });
      }
      return notes.sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
    },
    create(markdown: string): NoteDocument {
      folderReady(true);
      return write(randomUUID(), markdown);
    },
    read,
    save(id: string, markdown: string, revision: string): NoteDocument | "conflict" | null {
      const current = read(id);
      if (!current || current.markdown === markdown) return current;
      if (current.revision !== revision) return "conflict";
      return write(id, markdown);
    },
  };
}
