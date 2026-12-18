import { MAX_NOTE_BYTES, type NoteDocument, type NoteSummary } from "../../shared/notes.ts";
import { createNotesStore, NOTE_ID } from "../notes/store.ts";
import { ownerOrAdmin } from "../request-auth.ts";
import { PASS, type RouteHandler } from "./table.ts";

const COLLECTION = "/api/notes";
const BODY_LIMIT = MAX_NOTE_BYTES * 6 + 1024;

function summary({ id, title, updatedAt }: NoteDocument): NoteSummary {
  return { id, title, updatedAt };
}

export function createNotesRoutes(dataDir: string): RouteHandler {
  const store = createNotesStore(dataDir);
  return async ({ req, res, path, method, auth, json, readBody }) => {
    const collection = path === COLLECTION;
    const id = path.startsWith(`${COLLECTION}/`) ? path.slice(COLLECTION.length + 1) : "";
    if (!collection && !NOTE_ID.test(id)) return PASS;
    if (!ownerOrAdmin(auth)) return json(res, 403, { error: "Only the owner or an administrator can open these notes" });
    res.setHeader("cache-control", "no-store");

    if (method === "GET") {
      if (collection) return json(res, 200, { notes: store.list() });
      const note = store.read(id);
      return note ? json(res, 200, note) : json(res, 404, { error: "Note not found" });
    }

    if (method !== (collection ? "POST" : "PUT")) return PASS;
    const body = await readBody(req, BODY_LIMIT) as { markdown?: unknown; revision?: unknown } | null;
    const markdown = body?.markdown;
    if (typeof markdown !== "string") return json(res, 400, { error: "Expected Markdown text" });
    if (Buffer.byteLength(markdown) > MAX_NOTE_BYTES) return json(res, 413, { error: "Note is too large" });
    if (collection) return json(res, 201, store.create(markdown));

    const revision = body?.revision;
    if (typeof revision !== "string" || !/^[a-f0-9]{64}$/.test(revision)) {
      return json(res, 400, { error: "Expected a note revision" });
    }
    const note = store.save(id, markdown, revision);
    if (!note) return json(res, 404, { error: "Note not found" });
    if (note === "conflict") return json(res, 409, { error: "The note changed since it was opened" });
    return json(res, 200, { ...summary(note), revision: note.revision });
  };
}
