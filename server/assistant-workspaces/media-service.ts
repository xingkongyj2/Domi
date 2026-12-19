import { MOVIE_ASSISTANT_ID, workspaceAssistantFor } from "../../shared/assistant-workspaces.ts";
import { MEDIA_LIBRARY_INTERNAL, MEDIA_LIBRARY_MODULE, type MediaCommand, type MediaKind, type MediaWork } from "../../shared/media-library.ts";
import { ownerOrAdmin } from "../request-auth.ts";
import { PASS, type RouteContext, type RouteHandler } from "../routes/table.ts";
import type { BotRecord } from "../store.ts";
import { mediaCommandSchema } from "./media-schema.ts";
import { createMediaStore } from "./media-store.ts";
import { createTmdbProvider, MediaError, mediaTitleKey } from "./tmdb.ts";
import { matchingDemoWorks, mediaDemoFor } from "./media-demo.ts";
import { checkMediaPage, createMediaResourceSearch } from "./media-resources.ts";
import { egoBrowserStatus, egoInstallation } from "../ego-browser-status.ts";
import { filterDriveShares, shareStatus } from "./media-shares.ts";
import { checkEgoMediaPages, isEgoMediaPage, searchEgoMedia } from "./media-ego.ts";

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
  provider?: ReturnType<typeof createTmdbProvider>; token?: string;
  searchResources?: ReturnType<typeof createMediaResourceSearch>;
}) {
  const data = createMediaStore(deps.dataDir, deps.changed);
  const tmdb = deps.provider ?? createTmdbProvider();
  const token = deps.token;
  const searchResources = deps.searchResources ?? createMediaResourceSearch();

  function checkBot(botId: string) {
    const bot = deps.bot(botId);
    if (!bot || workspaceAssistantFor(bot) !== MOVIE_ASSISTANT_ID) throw new MediaError(404, "missing", "This assistant has no media workspace.");
  }

  async function metadata<T>(load: (token: string) => Promise<T>, cached?: () => T | undefined): Promise<T> {
    let failure = new MediaError(503, "unavailable", "Online media information is temporarily unavailable.");
    if (token) {
      try { return await load(token); } catch (error) {
        if (!(error instanceof MediaError) || (error.code !== "unavailable" && error.code !== "rateLimited")) throw error;
        failure = error;
      }
    }
    const saved = cached?.();
    if (saved === undefined) throw failure;
    return saved;
  }

  async function checkPages(urls: string[], ego: ReturnType<typeof egoInstallation>, episode?: number, signal?: AbortSignal) {
    const browserUrls = ego.status === "available" ? urls.filter(isEgoMediaPage) : [];
    const [browserPages, httpPages] = await Promise.all([
      ego.status === "available" && browserUrls.length ? checkEgoMediaPages(ego.executable, browserUrls, episode, signal) : [],
      Promise.all(urls.filter(url => !browserUrls.includes(url)).map(async url =>
        ({ ...await checkMediaPage(url, episode), via: "http" as const }))),
    ]);
    return [...browserPages, ...httpPages];
  }

  async function run(botId: string, command: MediaCommand, internal: boolean, active: () => void, signal?: AbortSignal, browser = internal) {
    const check = () => { active(); checkBot(botId); };
    check();
    switch (command.action) {
      case "list": {
        const query = command.query && mediaTitleKey(command.query);
        const entries = data.entries(botId).filter((entry) => {
          const matchesStatus = command.status === "queried" ? entry.lastQueriedAt !== null : !command.status || entry.status === command.status;
          const { title, originalTitle } = entry.work;
          return matchesStatus && (!query || mediaTitleKey(title).includes(query) || Boolean(originalTitle && mediaTitleKey(originalTitle).includes(query)));
        });
        return { entries: internal ? entries.slice(0, 20).map((entry) => ({
          ...entry, work: { ...entry.work, overview: entry.work.overview.slice(0, 160) },
        })) : entries, ...(internal && entries.length > 20 ? { total: entries.length } : {}) };
      }
      case "search": {
        const candidates = await metadata(
          (key) => tmdb.search(key, command.query, command.kind, command.year, command.language, signal),
          () => matchingDemoWorks(command.query, command.kind, command.year),
        );
        const exact = candidates.filter((candidate) => candidate.exact);
        let recorded = null;
        if (exact.length === 1) {
          const { kind, tmdbId } = exact[0]!.work;
          if (tmdbId !== null) {
            const ref = { kind, id: tmdbId };
            const work = await metadata((key) => tmdb.lookup(key, ref, command.language, signal), () => mediaDemoFor(ref)?.work);
            check();
            recorded = data.record(botId, work, {}, true);
          }
        }
        return { matches: candidates.map(({ work }) => ({ ...work, overview: work.overview.slice(0, 360) })), recorded };
      }
      case "resources": {
        const results = await searchResources(command.query, signal, command.driveType);
        check();
        const ego = browser ? egoInstallation() : { status: "restricted" as const };
        const missing = (["online", "drives"] as const).filter(key => results[key].status !== "ready" || !results[key].items.length);
        const pages = ego.status === "available" && missing.length
          ? await searchEgoMedia(ego.executable, missing, command.query, signal, command.driveType) : [];
        check();
        for (const [i, page] of pages.entries()) {
          if (page.status === "reachable" && page.items) {
            const previous = results[missing[i]!];
            results[missing[i]!] = { ...(previous.status === "ready" ? previous : {}), status: "ready", items: page.items,
              ...(page.reportedTotal !== undefined && { reportedTotal: page.reportedTotal }),
              ...(page.countsByDrive && { countsByDrive: page.countsByDrive }) };
          }
        }
        const drives = await filterDriveShares(results.drives, internal ? 8 : Infinity,
          (urls, deadline) => checkPages(urls, ego, undefined, deadline), signal);
        check();
        if (!internal) return { online: results.online, drives };
        const online = results.online.status === "ready" ? { ...results.online, items: results.online.items.slice(0, 8) } : results.online;
        return { online, drives, egoBrowser: ego.status,
          ...(pages.length && { browserSearch: pages.map(({ url, via, status, error }) => ({ url, via, status, error })) }) };
      }
      case "browser_status": return { egoBrowser: egoBrowserStatus() };
      case "check_pages": {
        const urls = [...new Set(command.urls)];
        const ego = egoInstallation();
        const pages = await checkPages(urls, ego, command.episode, signal);
        check();
        const byUrl = new Map(pages.map(page => [page.url, page]));
        const visible = urls.flatMap(url => {
          const page = byUrl.get(url);
          if (!page) return [];
          const drive = /^(?:pan\.|drive\.uc\.|www\.alipan\.)/.test(new URL(url).hostname) && new URL(url).pathname.startsWith("/s/");
          return drive && shareStatus(page) === "invalid" ? [] : [page];
        });
        return { pages: visible, egoBrowser: ego.status, ...(visible.length < urls.length && { filteredInvalid: urls.length - visible.length }) };
      }
      case "lookup": {
        const work = await metadata((key) => tmdb.lookup(key, command.ref, command.language, signal), () => mediaDemoFor(command.ref)?.work);
        check();
        return data.record(botId, work, {}, true);
      }
      case "refresh": {
        const entry = data.entries(botId).find((item) => item.id === command.id);
        if (!entry?.work.tmdbId) throw new MediaError(404, "missing", "This record has no TMDB match.");
        const ref = { kind: entry.work.kind, id: entry.work.tmdbId };
        const work = await metadata((key) => tmdb.lookup(key, ref, command.language, signal));
        check();
        return data.change(botId, entry.id, () => ({ work }));
      }
      case "images": return metadata((key) => tmdb.images(key, command.ref, signal), () => mediaDemoFor(command.ref)?.images);
      case "clearDemo": return data.clearDemo(botId);
      case "record": return data.record(botId, manualWork(command.title, command.kind, command.year), command.patch, !Object.keys(command.patch).length);
      case "update": return data.patch(botId, command.id, command.patch, command.revision);
      case "remove": return data.change(botId, command.id, () => ({ removedAt: Date.now() }), command.revision);
      case "restore": return data.change(botId, command.id, () => ({ removedAt: undefined }), command.revision, true);
    }
  }

  function command(botId: string, input: unknown, internal = false, active = () => {}, signal?: AbortSignal, browser = internal) {
    return reply(async () => {
      const parsed = mediaCommandSchema.safeParse(input);
      if (!parsed.success) throw new MediaError(400, "invalid", "Invalid media library command. Check the action and its fields.");
      if (!internal && parsed.data.action === "browser_status") throw new MediaError(403, "forbidden", "Browser status is available to the movie assistant in its direct conversation.");
      if (!internal && parsed.data.action === "check_pages") throw new MediaError(403, "forbidden", "Page checks are available to the movie assistant in its direct conversation.");
      if (internal && (parsed.data.action === "remove" || parsed.data.action === "restore" || parsed.data.action === "clearDemo")) {
        throw new MediaError(403, "forbidden", "Use the media workspace to remove or restore a record.");
      }
      return run(botId, parsed.data, internal, active, signal, browser);
    });
  }

  const routes: RouteHandler = async ({ req, res, url, path, method, auth, json, readBody }) => {
    const prefix = MEDIA_LIBRARY_MODULE + "/";
    if (!path.startsWith(prefix)) return PASS;
    const match = /^([\w-]{1,128})\/(query|resources)$/.exec(path.slice(prefix.length));
    if (!match || (method !== "GET" && method !== "POST")) return PASS;
    if (!ownerOrAdmin(auth)) return json(res, 403, { code: "forbidden", error: "Only an administrator can access this library." });
    res.setHeader("cache-control", "no-store");
    if (match[2] === "resources") {
      const controller = new AbortController();
      const close = () => controller.abort();
      res.once("close", close);
      try {
        const input = method === "POST" ? await readBody(req, 12000) :
          { query: url.searchParams.get("q"), driveType: url.searchParams.get("driveType") ?? undefined };
        const result = await command(match[1]!, { ...input, action: "resources" }, false, undefined, controller.signal, method === "POST");
        if (!controller.signal.aborted) json(res, result.status, result.body);
        return;
      } finally {
        res.off("close", close);
      }
    }
    const input = method === "POST" ? await readBody(req, 12_000) : { action: "list" };
    const result = await command(match[1]!, input);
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
