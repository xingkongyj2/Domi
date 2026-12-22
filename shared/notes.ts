import { plainPreviewText } from "./plain-preview.ts";

/** A personal note as shown in the list, with its title taken from the Markdown. */
export interface NoteSummary {
  id: string;
  title: string;
  updatedAt: number;
  /** Creation time in epoch milliseconds, preserved across atomic saves. */
  createdAt?: number;
  /** Bytes in the Markdown file, excluding linked attachments. */
  sizeBytes?: number;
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
  covers?: { name: string; count: number; createdAt?: number; first?: NoteSummary }[];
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

function firstHeading(content: string) {
  const wrapper = /^(?:[ \t]*\r?\n)*<div align="(left|center|right)">\r?\n/.exec(content);
  const start = wrapper?.[0].length ?? 0;
  const match = /^(?:[ \t]*\r?\n)*( {0,3}#(?=[ \t\r\n]|$)[^\r\n]*)/.exec(content.slice(start));
  if (!match) return;
  const end = start + match[0].length;
  const closing = wrapper && /^(?:[ \t]*\r?\n)+<\/div>(?=\r?\n|$)/.exec(content.slice(end));
  if (wrapper && !closing) return;
  const align = wrapper?.[1];
  const alignment = align === "center" || align === "right" || align === "left" ? align : undefined;
  const heading = content.slice(0, end + (closing?.[0].length ?? 0));
  const text = match[1].replace(/[ \t]+#+[ \t]*$/, "").trim().slice(1).trim();
  const inline = text.replace(/^([-*+>])(?=\s)/, "\\$1").replace(/^(\d{1,9})([.)])(?=\s)/, "$1\\$2");
  const title = plainPreviewText(inline).replace(/==(?=\S)(.*?\S)==/g, "$1") || text;
  return { heading, title, alignment } as const;
}

export function splitNote(markdown: string) {
  const metadata = noteFrontmatter(markdown);
  const content = markdown.slice(metadata.length);
  const { heading, title, alignment } = firstHeading(content) ?? { heading: "", title: "" };
  const rest = content.slice(heading.length);
  const separator = heading ? /^(?:[ \t]*\r?\n)+/.exec(rest)?.[0] ?? "" : "";
  const newline = markdown.includes("\r\n") ? "\r\n" : "\n";
  return { metadata, heading, title, alignment, separator, body: rest.slice(separator.length), newline };
}

export function noteMarkdown(note: ReturnType<typeof splitNote>, title: string, body: string) {
  const { metadata, newline, alignment } = note;
  if (!title.trim() && !body) return metadata;
  const prefix = metadata && !metadata.endsWith("\n") ? metadata + newline : metadata;
  const gap = newline + newline;
  let heading = note.heading;
  if (!heading || title !== note.title) {
    heading = title.trim() ? "# " + title.trim().replace(/[\\`*_[\]#~|]/g, "\\$&") : "#";
    if (alignment && title.trim()) heading = `<div align="${alignment}">${gap}${heading}${gap}</div>`;
  }
  return prefix + heading + (body ? (note.separator || gap) + body : "");
}

export function noteForExport(markdown: string) {
  const { metadata, heading, body } = splitNote(markdown);
  return heading.trim() === "#" ? metadata + body : markdown;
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
