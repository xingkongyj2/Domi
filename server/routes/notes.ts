import {
  NOTE_IMAGE_PATH, MAX_NOTE_BYTES, MAX_NOTE_FOLDER_DEPTH, validNoteFolderName, validNoteFolderPath, validNoteTitle,
  type NoteDocument, type NoteSummary,
} from "../../shared/notes.ts";
import { IMAGE_MAX_BYTES } from "../attachments.ts";
import { createNotesStore, NOTE_ID, ORDER_LIMIT } from "../notes/store.ts";
import { ownerOrAdmin } from "../request-auth.ts";
import { PASS, type RouteHandler } from "./table.ts";

const COLLECTION = "/api/notes";
const BODY_LIMIT = MAX_NOTE_BYTES * 6 + 1024;

function isOrder(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function summary({ id, title, updatedAt, createdAt, sizeBytes }: NoteDocument): NoteSummary {
  return { id, title, updatedAt, createdAt, sizeBytes };
}

export function createNotesRoutes(dataDir: string): RouteHandler {
  const store = createNotesStore(dataDir);
  return async ({ req, res, path, method, url, auth, json, readBody }) => {
    const images = path === NOTE_IMAGE_PATH.slice(0, -1);
    const imageId = path.startsWith(NOTE_IMAGE_PATH) ? path.slice(NOTE_IMAGE_PATH.length) : "";
    const search = path === `${COLLECTION}/search`;
    const collection = path === COLLECTION;
    const folders = path === `${COLLECTION}/folders`;
    const restore = path === `${COLLECTION}/restore`;
    const reorder = path === `${COLLECTION}/order`;
    const id = path.startsWith(`${COLLECTION}/`) ? path.slice(COLLECTION.length + 1) : "";
    if (!search && !images && !NOTE_ID.test(imageId) && !collection && !folders && !restore && !reorder && !NOTE_ID.test(id)) return PASS;
    if (!ownerOrAdmin(auth)) return json(res, 403, { error: "Only the owner or an administrator can open these notes" });
    res.setHeader("cache-control", "no-store");
    const parent = url.searchParams.getAll("folder");
    if (!validNoteFolderPath(parent)) {
      return json(res, 400, { error: "Invalid notes folder" });
    }

    const missing = () => json(res, 404, { error: "Note or folder not found" });
    const exists = () => json(res, 409, { error: "Destination already exists" });
    const tooLarge = () => json(res, 413, { error: "Note is too large" });
    if (images) {
      if (method !== "POST") return PASS;
      const body = await readBody(req, Math.ceil(IMAGE_MAX_BYTES / 3) * 4 + 128) as { data?: unknown } | null;
      if (typeof body?.data === "string" && /^[A-Za-z0-9+/]+={0,2}$/.test(body.data)) {
        const bytes = Buffer.from(body.data, "base64");
        if (bytes.length > IMAGE_MAX_BYTES) return json(res, 413, { error: "Image too large" });
        const key = store.addImage(bytes);
        if (key) return json(res, 201, { url: NOTE_IMAGE_PATH + key });
      }
      return json(res, 400, { error: "Invalid image" });
    }
    if (imageId) {
      if (method !== "GET") return PASS;
      const image = store.image(imageId);
      if (!image) return missing();
      res.setHeader("Content-Type", image.mime);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      res.end(image.bytes);
      return;
    }
    if (search) {
      if (method !== "GET") return PASS;
      const query = url.searchParams.get("q")?.trim() ?? "";
      const titles = url.searchParams.get("scope") === "titles";
      if ((!query && !titles) || query.length > 200) return json(res, 400, { error: "Invalid search" });
      return json(res, 200, await store.search(query, () => res.destroyed, titles));
    }
    if (reorder) {
      if (method !== "PUT") return PASS;
      const body = await readBody(req, ORDER_LIMIT * 2 + 128) as { order?: unknown; previous?: unknown } | null;
      if (!isOrder(body?.order) || (body.previous !== undefined && !isOrder(body.previous))) {
        return json(res, 400, { error: "Invalid note order" });
      }
      const result = store.reorder(parent, body.order, body.previous);
      if (result === "conflict") return json(res, 409, { error: "The notes list changed" });
      return result ? json(res, 200, { ok: true }) : missing();
    }

    if (restore) {
      if (method !== "POST") return PASS;
      const body = await readBody(req, 1024) as { token?: unknown } | null;
      if (typeof body?.token !== "string" || !NOTE_ID.test(body.token)) return json(res, 400, { error: "Invalid restore token" });
      const result = store.restore(parent, body.token);
      if (result === "exists") return exists();
      return result ? json(res, 200, { ok: true }) : missing();
    }

    if (!collection && method === "DELETE") {
      const deleted = folders ? store.deleteFolder(parent) : store.deleteNote(id, parent);
      return deleted ? json(res, 200, deleted) : missing();
    }

    if (folders) {
      if (method !== "POST" && method !== "PATCH") return PASS;
      const body = await readBody(req, 4096) as { name?: unknown } | null;
      const name = typeof body?.name === "string" ? body.name.trim() : "";
      const creating = method === "POST";
      if (!validNoteFolderName(name) || (creating ? parent.length >= MAX_NOTE_FOLDER_DEPTH : !parent.length)) {
        return json(res, 400, { error: "Invalid folder name" });
      }
      const result = creating ? store.createFolder(parent, name) : store.renameFolder(parent, name);
      if (result === "exists") return exists();
      return result ? json(res, creating ? 201 : 200, { name }) : missing();
    }

    if (!collection && method === "PATCH") {
      const body = await readBody(req, 16_384) as { destination?: unknown; title?: unknown } | null;
      if (validNoteFolderPath(body?.destination) && body?.title === undefined) {
        const result = store.move(id, parent, body.destination);
        if (result === "exists") return exists();
        return result ? json(res, 200, result) : missing();
      }
      if (validNoteTitle(body?.title) && body?.destination === undefined) {
        const result = store.rename(id, parent, body.title);
        if (result === "too-large") return tooLarge();
        return result ? json(res, 200, result) : missing();
      }
      return json(res, 400, { error: "Expected a title or destination folder" });
    }

    if (method === "GET") {
      if (collection) {
        const listing = store.list(parent, url.searchParams.has("gallery"));
        return listing ? json(res, 200, listing) : json(res, 404, { error: "Notes folder not found" });
      }
      const note = store.read(id, parent);
      return note ? json(res, 200, note) : json(res, 404, { error: "Note not found" });
    }

    if (method !== (collection ? "POST" : "PUT")) return PASS;
    const body = await readBody(req, BODY_LIMIT) as { markdown?: unknown; revision?: unknown } | null;
    const markdown = body?.markdown;
    if (typeof markdown !== "string") return json(res, 400, { error: "Expected Markdown text" });
    if (Buffer.byteLength(markdown) > MAX_NOTE_BYTES) return tooLarge();
    if (collection) {
      const note = store.create(markdown, parent);
      return note ? json(res, 201, note) : json(res, 404, { error: "Notes folder not found" });
    }

    const revision = body?.revision;
    if (typeof revision !== "string" || !/^[a-f0-9]{64}$/.test(revision)) {
      return json(res, 400, { error: "Expected a note revision" });
    }
    const note = store.save(id, markdown, revision, parent);
    if (!note) return json(res, 404, { error: "Note not found" });
    if (note === "conflict") return json(res, 409, { error: "The note changed since it was opened" });
    return json(res, 200, { ...summary(note), revision: note.revision });
  };
}
