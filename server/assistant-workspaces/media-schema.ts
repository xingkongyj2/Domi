import { z } from "zod";
import { MEDIA_KINDS, MEDIA_STATUSES, PANHUNT_DRIVE_TYPES, mediaResourceUrl } from "../../shared/media-library.ts";

export const mediaTitle = z.string().trim().min(1).max(240);
const year = z.int().min(1800).max(2200);
const kind = z.enum(MEDIA_KINDS);
const id = z.uuid();
const mediaId = z.int().positive();
const isoDate = z.iso.date().nullable();
const timestamp = z.int().min(0);
const image = z.string().regex(/^\/[\w-]+\.(?:jpg|jpeg|png|webp)$/i).nullable();
const status = z.enum(MEDIA_STATUSES);
const progress = z.strictObject({ season: z.int().min(0).max(999), episode: z.int().min(1).max(99999) });
const episode = progress.extend({ airDate: isoDate });

export const mediaWorkSchema = z.strictObject({
  title: mediaTitle, originalTitle: mediaTitle.optional(), kind, year: year.nullable(), tmdbId: mediaId.nullable(),
  genres: z.array(z.int().positive()).max(32).optional(), rating: z.number().min(0).max(10).optional(),
  overview: z.string().max(4000), poster: image, backdrop: image,
  totalEpisodes: z.int().min(0).nullable(), lastEpisode: episode.nullable(), nextEpisode: episode.nullable(),
});

export const mediaEntrySchema = z.strictObject({
  id, revision: z.uuid(), demo: z.literal(true).optional(), work: mediaWorkSchema, status: status.nullable(),
  progress: progress.nullable(), pinned: z.boolean(), lastQueriedAt: timestamp.nullable(), updatedAt: timestamp,
});

const patch = z.strictObject({ status: status.nullable().optional(), progress: progress.nullable().optional(), pinned: z.boolean().optional() });
const language = z.string().regex(/^[a-z]{2}(?:-[A-Z]{2})?$/).optional();
const ref = z.strictObject({ id: mediaId, kind });
export const mediaCommandSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("list"), query: mediaTitle.optional(), status: z.enum([...MEDIA_STATUSES, "queried"]).optional() }),
  z.strictObject({ action: z.literal("search"), query: mediaTitle, kind: kind.optional(), year: year.optional(), language }),
  z.strictObject({ action: z.literal("resources"), query: mediaTitle, driveType: z.enum(PANHUNT_DRIVE_TYPES).optional() }),
  z.strictObject({ action: z.literal("check_pages"), urls: z.array(z.string().refine((value) => !!mediaResourceUrl(value))).min(1).max(8), episode: z.int().min(1).max(99999).optional() }),
  z.strictObject({ action: z.literal("browser_status") }),
  z.strictObject({ action: z.literal("lookup"), ref, language }),
  z.strictObject({ action: z.literal("refresh"), id, language }),
  z.strictObject({ action: z.literal("images"), ref }),
  z.strictObject({ action: z.literal("clearDemo") }),
  z.strictObject({ action: z.literal("record"), title: mediaTitle, kind, year: year.optional(), patch }),
  z.strictObject({ action: z.literal("update"), id, patch, revision: id.optional() }),
  z.strictObject({ action: z.literal("remove"), id, revision: id }),
  z.strictObject({ action: z.literal("restore"), id, revision: id }),
]);
