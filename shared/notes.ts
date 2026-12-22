/** A personal note as shown in the list, with its title taken from the Markdown. */
export interface NoteSummary {
  id: string;
  title: string;
  updatedAt: number;
  /** A short Markdown excerpt for the library, excluding the title. */
  preview?: string;
}

/** A note and the revision an editor must send back when saving it. */
export interface NoteDocument extends NoteSummary {
  markdown: string;
  revision: string;
}

export const MAX_NOTE_BYTES = 512 * 1024;

/** Names of directories from the notes root to the directory being shown. */
export type NoteFolderPath = readonly string[];

export interface NoteListing {
  folders: string[];
  notes: NoteSummary[];
  covers?: { name: string; count: number; first?: NoteSummary }[];
  /** Manual order within this directory, mixing note IDs and prefixed folder names. */
  order?: string[];
}

export interface NoteMatch extends NoteSummary {
  folder: NoteFolderPath;
  excerpt: string;
}

export const NOTE_IMAGE_PATH = "/api/notes/images/";

export function noteFrontmatter(markdown: string) {
  return /^---[ \t]*\r?\n[\s\S]+?\r?\n---[ \t]*(?:\r?\n|$)/.exec(markdown)?.[0] ?? "";
}

export function notePreview(markdown: string) {
  const offset = noteFrontmatter(markdown).length;
  const lines = markdown.slice(offset, offset + 1400).replace(/^<div align="(?:left|center|right)">\r?$|^<\/div>\r?$/gm, "").trimStart().split(/\r?\n/);
  if (!/^(!\[|```|~~~|:::|\|)/.test(lines[0] ?? "")) lines.shift();
  return lines.join("\n").trim().slice(0, 800);
}

export function noteFolderKey(name: string) {
  return `folder:${name}`;
}

export function noteListingKeys({ folders, notes }: NoteListing) {
  return [...folders.map(noteFolderKey), ...notes.map((note) => note.id)];
}

export const MAX_NOTE_FOLDER_DEPTH = 12;
export const MAX_NOTE_TITLE_LENGTH = 160;

export function validNoteFolderPath(value: unknown): value is NoteFolderPath {
  return Array.isArray(value) && value.length <= MAX_NOTE_FOLDER_DEPTH
    && value.every((part) => typeof part === "string" && validNoteFolderName(part));
}

export function validNoteTitle(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= MAX_NOTE_TITLE_LENGTH
    && !/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(value);
}

export function validNoteFolderName(name: string): boolean {
  return name.length <= 96 && new TextEncoder().encode(name).length <= 240 && name.trim() === name && name.length > 0
    && !name.startsWith(".") && !name.endsWith(".")
    && !/[\\/:*?"<>|]/.test(name) && !/[\p{Cc}\p{Cs}]/u.test(name)
    && !/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?: *\.|$)/i.test(name);
}
