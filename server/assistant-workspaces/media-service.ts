import { MOVIE_ASSISTANT_ID, workspaceAssistantFor } from "../../shared/assistant-workspaces.ts";
import { MEDIA_LIBRARY_INTERNAL, MEDIA_LIBRARY_MODULE, type MediaCommand, type MediaKind, type MediaWork } from "../../shared/media-library.ts";
import { ownerOrAdmin } from "../request-auth.ts";
import { PASS, type RouteContext, type RouteHandler } from "../routes/table.ts";
import type { BotRecord } from "../store.ts";
import { mediaCommandSchema, mediaTokenSchema } from "./media-schema.ts";
import { createMediaStore } from "./media-store.ts";
import { createTmdbProvider, MediaError, mediaTitleKey } from "./tmdb.ts";

function manualWork(title: string, kind: MediaKind, year?: number): MediaWork {
  return { title, kind, year: year ?? null, tmdbId: null, overview: "", poster: null, backdrop: null, totalEpisodes: null, lastEpisode: null, nextEpisode: null };
}

type MediaReply = { status: number; body: unknown };

async function reply(run: () => Promise<unknown>): Promise<MediaReply> {
  try { return { status: 200, body: await run() }; } catch (error) {
    if (!(error instanceof MediaError)) throw error;
    return { status: error.status, body: { code: error.code, error: error.message } };
  }
}

export function createMediaService(deps: {
  dataDir: string; bot: (id: string) => BotRecord | null | undefined; changed: (id: string) => void;
  provider?: ReturnType<typeof createTmdbProvider>;
}) {
  const data = createMediaStore(deps.dataDir, deps.changed);
  const tmdb = deps.provider ?? createTmdbProvider();
  const connecting = new Set<string>();

  function checkBot(botId: string) {
    const bot = deps.bot(botId);
    if (!bot || workspaceAssistantFor(bot) !== MOVIE_ASSISTANT_ID) throw new MediaError(404, "missing", "This assistant has no media workspace.");
  }

  function tokenFor(botId: string) {
    const token = data.token(botId);
    if (!token) throw new MediaError(422, "disconnected", "Connect TMDB in the media workspace to look up online metadata.");
    return token;
  }

  async function run(botId: string, command: MediaCommand, internal: boolean, active: () => void, signal?: AbortSignal) {
    const check = (token?: string) => {
      active();
      checkBot(botId);
      if (token !== undefined && token !== data.token(botId)) throw new MediaError(409, "conflict", "The TMDB connection changed. Retry the lookup.");
    };
    check();
    switch (command.action) {
      case "list": {
        const query = command.query && mediaTitleKey(command.query);
        const entries = data.entries(botId).filter((entry) => {
          const matchesStatus = command.status === "queried" ? entry.lastQueriedAt !== null : !command.status || entry.status === command.status;
          const { title, originalTitle } = entry.work;
          return matchesStatus && (!query || mediaTitleKey(title).includes(query) || Boolean(originalTitle && mediaTitleKey(originalTitle).includes(query)));
        });
        return { connected: Boolean(data.token(botId)), entries: internal ? entries.slice(0, 20).map((entry) => ({
          ...entry, work: { ...entry.work, overview: entry.work.overview.slice(0, 160) },
        })) : entries, ...(internal && entries.length > 20 ? { total: entries.length } : {}) };
      }
      case "search": {
        const token = tokenFor(botId);
        const candidates = await tmdb.search(token, command.query, command.kind, command.year, command.language, signal);
        const exact = candidates.filter((candidate) => candidate.exact);
        let recorded = null;
        if (exact.length === 1) {
          const { kind, tmdbId } = exact[0]!.work;
          if (tmdbId !== null) {
            const work = await tmdb.lookup(token, { kind, id: tmdbId }, command.language, signal);
            check(token);
            recorded = data.record(botId, work, {}, true);
          }
        }
        return { matches: candidates.map(({ work }) => ({ ...work, overview: work.overview.slice(0, 360) })), recorded };
      }
      case "lookup": {
        const token = tokenFor(botId);
        const work = await tmdb.lookup(token, command.ref, command.language, signal);
        check(token);
        return data.record(botId, work, {}, true);
      }
      case "refresh": {
        const entry = data.entries(botId).find((item) => item.id === command.id);
        if (!entry?.work.tmdbId) throw new MediaError(404, "missing", "This record has no TMDB match.");
        const token = tokenFor(botId);
        const work = await tmdb.lookup(token, { kind: entry.work.kind, id: entry.work.tmdbId }, command.language, signal);
        check(token);
        return data.change(botId, entry.id, () => ({ work }));
      }
      case "images": return tmdb.images(tokenFor(botId), command.ref, signal);
      case "record": return data.record(botId, manualWork(command.title, command.kind, command.year), command.patch, !Object.keys(command.patch).length);
      case "update": return data.patch(botId, command.id, command.patch, command.revision);
      case "remove": return data.change(botId, command.id, () => ({ removedAt: Date.now() }), command.revision);
      case "restore": return data.change(botId, command.id, () => ({ removedAt: undefined }), command.revision, true);
    }
  }

  function command(botId: string, input: unknown, internal = false, active = () => {}, signal?: AbortSignal) {
    return reply(async () => {
      const parsed = mediaCommandSchema.safeParse(input);
      if (!parsed.success) throw new MediaError(400, "invalid", "Invalid media library command. Check the action and its fields.");
      if (internal && (parsed.data.action === "remove" || parsed.data.action === "restore")) {
        throw new MediaError(403, "forbidden", "Use the media workspace to remove or restore a record.");
      }
      return run(botId, parsed.data, internal, active, signal);
    });
  }

  const routes: RouteHandler = async ({ req, res, path, method, auth, json, readBody }) => {
    const prefix = MEDIA_LIBRARY_MODULE + "/";
    if (!path.startsWith(prefix)) return PASS;
    const match = /^([\w-]{1,128})\/(query|tmdb)$/.exec(path.slice(prefix.length));
    if (!match || !(method === "POST" || (method === "GET" && match[2] === "query") || (method === "DELETE" && match[2] === "tmdb"))) return PASS;
    if (!ownerOrAdmin(auth)) return json(res, 403, { code: "forbidden", error: "Only an administrator can access this library." });
    res.setHeader("cache-control", "no-store");
    const [, botId = "", route] = match;
    const body = method === "POST" ? await readBody(req, 12_000) : null;
    const result = route === "query" ? await command(botId, method === "GET" ? { action: "list" } : body) : await reply(async () => {
      checkBot(botId);
      if (connecting.has(botId)) throw new MediaError(409, "conflict", "A TMDB connection is already being checked.");
      if (method === "DELETE") {
        data.setToken(botId, null);
        return { connected: false };
      }
      const request = mediaTokenSchema.safeParse(body);
      if (!request.success) throw new MediaError(400, "invalidToken", "Enter the TMDB API read access token.");
      connecting.add(botId);
      try {
        await tmdb.verify(request.data.token);
        checkBot(botId);
        data.setToken(botId, request.data.token);
        return { connected: true };
      } finally { connecting.delete(botId); }
    });
    return json(res, result.status, result.body);
  };

  async function internal({ method, path, res, json, botId, allowed, read, active, signal }: Pick<RouteContext, "method" | "path" | "res" | "json"> & {
    botId: string; allowed: () => boolean; read: () => Promise<unknown>; active: () => void; signal: AbortSignal;
  }) {
    if (method !== "POST" || path !== MEDIA_LIBRARY_INTERNAL) return PASS;
    if (!allowed()) return json(res, 403, { code: "forbidden", error: "Use this tool in the owner's direct conversation with the installed media assistant." });
    res.setHeader("cache-control", "no-store");
    const result = await command(botId, await read(), true, active, signal);
    return json(res, result.status, result.body);
  }

  return { discard: data.discard, internal, routes };
}
