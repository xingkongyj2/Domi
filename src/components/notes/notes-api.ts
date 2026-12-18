import { api } from "@/state/api";
import type { NoteDocument, NoteSummary } from "../../../shared/notes";

const PATH = "/api/notes";

export const notesApi = {
  list: (signal: AbortSignal) => api<{ notes: NoteSummary[] }>(PATH, { signal }),
  read: (id: string, signal: AbortSignal) => api<NoteDocument>(`${PATH}/${id}`, { signal }),
  create: (markdown: string) => api<NoteDocument>(PATH, { method: "POST", body: JSON.stringify({ markdown }) }),
  save(id: string, markdown: string, revision: string) {
    const body = JSON.stringify({ markdown, revision });
    return api<NoteSummary & { revision: string }>(`${PATH}/${id}`, {
      method: "PUT", body, timeoutMs: 15_000, keepalive: new Blob([body]).size < 60_000,
    });
  },
};
