import { z } from "zod";
import { mediaArtwork, type MediaEpisode, type MediaImages, type MediaKind, type MediaRef, type MediaWork } from "../../shared/media-library.ts";

const rawEpisode = z.object({ season_number: z.int().min(0).max(999), episode_number: z.int().positive().max(99999), air_date: z.iso.date().nullish() });
const rawWork = z.object({
  id: z.int().positive(),
  title: z.string().optional(), name: z.string().optional(),
  original_title: z.string().optional(), original_name: z.string().optional(),
  media_type: z.enum(["movie", "tv"]).optional(),
  genre_ids: z.array(z.int().positive()).optional(),
  genres: z.array(z.object({ id: z.int().positive() })).optional(),
  vote_average: z.number().min(0).max(10).optional(),
  release_date: z.string().optional(), first_air_date: z.string().optional(),
  overview: z.string().nullish(), poster_path: z.string().nullish(), backdrop_path: z.string().nullish(),
  number_of_episodes: z.int().min(0).nullish(),
  last_episode_to_air: rawEpisode.nullish(), next_episode_to_air: rawEpisode.nullish(),
  adult: z.boolean().optional(),
});
const rawImage = z.object({
  file_path: z.string(), width: z.int().positive(), height: z.int().positive(), iso_639_1: z.string().length(2).nullish(),
});
const imageResponse = z.object({ posters: z.array(rawImage), backdrops: z.array(rawImage) });
type RawWork = z.infer<typeof rawWork>;

export class MediaError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function missingResult() { return new MediaError(404, "missing", "TMDB did not return this title."); }
function unavailable() { return new MediaError(502, "unavailable", "Could not reach TMDB or read its response."); }

function toEpisode(raw: z.infer<typeof rawEpisode> | null | undefined): MediaEpisode | null {
  return raw ? { season: raw.season_number, episode: raw.episode_number, airDate: raw.air_date ?? null } : null;
}

function artworkPath(path: string | null | undefined) {
  return path && mediaArtwork(path, "w342") ? path : null;
}

function toWork(raw: RawWork, kind: MediaKind): MediaWork | null {
  const originalTitle = (raw.original_title || raw.original_name || "").trim().slice(0, 240);
  const title = (raw.title || raw.name || originalTitle).trim().slice(0, 240);
  if (!title || raw.adult) return null;
  const year = Number((raw.release_date ?? raw.first_air_date)?.slice(0, 4));
  return {
    title, ...(originalTitle && originalTitle !== title ? { originalTitle } : {}), kind, tmdbId: raw.id, year: year >= 1800 && year <= 2200 ? year : null,
    genres: (raw.genres?.map(({ id }) => id) ?? raw.genre_ids ?? []).slice(0, 32),
    ...(raw.vote_average ? { rating: raw.vote_average } : {}),
    overview: raw.overview?.trim().slice(0, 4000) ?? "", poster: artworkPath(raw.poster_path), backdrop: artworkPath(raw.backdrop_path),
    totalEpisodes: raw.number_of_episodes ?? null, lastEpisode: toEpisode(raw.last_episode_to_air), nextEpisode: toEpisode(raw.next_episode_to_air),
  };
}

export function mediaTitleKey(title: string): string {
  const normalized = title.normalize("NFKC").toLowerCase();
  return normalized.replace(/[\p{P}\p{Z}\s]/gu, "") || normalized.trim();
}

export function createTmdbProvider(fetcher: typeof fetch = fetch, base = "https://api.themoviedb.org/3") {
  async function request(token: string, path: string, query: Record<string, string> = {}, signal?: AbortSignal): Promise<unknown> {
    const timeout = AbortSignal.timeout(8_000);
    const url = new URL(base + path);
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    const requestSignal = signal ? AbortSignal.any([timeout, signal]) : timeout;
    const init: RequestInit = {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, redirect: "error", signal: requestSignal,
    };
    const response = await fetcher(url, init).catch(() => {
      if (requestSignal.aborted) throw unavailable();
      return fetcher(url, init);
    }).catch(() => { throw unavailable(); });
    if (response.status === 401 || response.status === 403) throw unavailable();
    if (response.status === 404) throw missingResult();
    if (response.status === 429) throw new MediaError(429, "rateLimited", "TMDB is busy. Try again shortly.");
    if (!response.ok) throw unavailable();
    try { return await response.json(); } catch { throw unavailable(); }
  }

  return {
    async search(token: string, query: string, kind?: MediaKind, year?: number, language = "zh-CN", signal?: AbortSignal) {
      const result = z.object({ results: z.array(z.unknown()) }).safeParse(
        await request(token, `/search/${kind ?? "multi"}`, { query, language, include_adult: "false" }, signal),
      );
      if (!result.success) throw unavailable();
      return result.data.results.flatMap((candidate) => {
        const raw = rawWork.safeParse(candidate);
        if (!raw.success) return [];
        const type = kind ?? raw.data.media_type;
        if (!type) return [];
        const work = toWork(raw.data, type);
        return work && (year === undefined || year === work.year)
          ? [{ work, exact: [work.title, work.originalTitle].some((title) => title && mediaTitleKey(title) === mediaTitleKey(query)) }]
          : [];
      });
    },
    async lookup(token: string, ref: MediaRef, language = "zh-CN", signal?: AbortSignal) {
      const result = rawWork.safeParse(await request(token, `/${ref.kind}/${ref.id}`, { language }, signal));
      if (!result.success || result.data.id !== ref.id) throw unavailable();
      const work = toWork(result.data, ref.kind);
      if (!work) throw missingResult();
      return work;
    },
    async images(token: string, ref: MediaRef, signal?: AbortSignal): Promise<MediaImages> {
      const result = imageResponse.safeParse(await request(token, `/${ref.kind}/${ref.id}/images`, {}, signal));
      if (!result.success) throw unavailable();
      const select = (rows: z.infer<typeof rawImage>[], vertical: boolean) => rows
        .filter(({ file_path, width, height }) => artworkPath(file_path) && (vertical ? height > width : width > height))
        .slice(0, 32).map(({ file_path, width, height, iso_639_1 }) => ({ path: file_path, width, height, language: iso_639_1 ?? null }));
      return { posters: select(result.data.posters, true), backdrops: select(result.data.backdrops, false) };
    },
  };
}
