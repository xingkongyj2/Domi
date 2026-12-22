import { api } from "@/state/api";
import type { NoteDocument, NoteFolderPath, NoteListing, NoteMatch, NoteSummary } from "../../../shared/notes";

const PATH = "/api/notes";

export type NoteFile = { kind: "note"; id: string; name: string };
export type NoteEntry = NoteFile | { kind: "folder"; name: string };

function inFolder(path: string, folder: NoteFolderPath) {
  const query = new URLSearchParams(folder.map((part) => ["folder", part]));
  return folder.length ? `${path}?${query}` : path;
}

function entryPath(entry: NoteEntry, folder: NoteFolderPath) {
  return entry.kind === "folder"
    ? inFolder(`${PATH}/folders`, [...folder, entry.name])
    : inFolder(`${PATH}/${entry.id}`, folder);
}

export const notesApi = {
  list: (folder: NoteFolderPath, signal: AbortSignal, gallery = false) => {
    const url = inFolder(PATH, folder);
    return api<NoteListing>(gallery ? url + (folder.length ? "&gallery" : "?gallery") : url, { signal });
  },
  search: (query: string, signal: AbortSignal, titles = false) =>
    api<NoteMatch[]>(PATH + "/search?" + new URLSearchParams({ q: query, scope: titles ? "titles" : "all" }), { signal }),
  image: (data: string) => api<{ url: string }>(PATH + "/images", { method: "POST", body: JSON.stringify({ data }) }),
  reorder: (folder: NoteFolderPath, order: string[], previous?: string[]) =>
    api<{ ok: true }>(inFolder(`${PATH}/order`, folder), {
      method: "PUT", body: JSON.stringify({ order, previous }), timeoutMs: 15_000,
    }),
  read: (id: string, folder: NoteFolderPath, signal: AbortSignal) => api<NoteDocument>(inFolder(`${PATH}/${id}`, folder), { signal }),
  create: (markdown: string, folder: NoteFolderPath) => api<NoteDocument>(inFolder(PATH, folder), { method: "POST", body: JSON.stringify({ markdown }) }),
  createFolder: (name: string, folder: NoteFolderPath) => api<{ name: string }>(inFolder(`${PATH}/folders`, folder), {
    method: "POST", body: JSON.stringify({ name }), timeoutMs: 15_000,
  }),
  move: (note: NoteFile, folder: NoteFolderPath, destination: NoteFolderPath) =>
    api<NoteDocument>(entryPath(note, folder), { method: "PATCH", body: JSON.stringify({ destination }), timeoutMs: 15_000 }),
  rename: (entry: NoteEntry, folder: NoteFolderPath, name: string) =>
    api<NoteDocument | { name: string }>(entryPath(entry, folder), {
      method: "PATCH", body: JSON.stringify(entry.kind === "folder" ? { name } : { title: name }), timeoutMs: 15_000,
    }),
  remove: (entry: NoteEntry, folder: NoteFolderPath) =>
    api<{ token: string }>(entryPath(entry, folder), { method: "DELETE", timeoutMs: 15_000 }),
  restore: (folder: NoteFolderPath, token: string) =>
    api<{ ok: true }>(inFolder(`${PATH}/restore`, folder), { method: "POST", body: JSON.stringify({ token }), timeoutMs: 15_000 }),
  save(id: string, markdown: string, revision: string, folder: NoteFolderPath) {
    const body = JSON.stringify({ markdown, revision });
    return api<NoteSummary & { revision: string }>(inFolder(`${PATH}/${id}`, folder), {
      method: "PUT", body, timeoutMs: 15_000, keepalive: new Blob([body]).size < 60_000,
    });
  },
};
