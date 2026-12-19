import { MEDIA_KINDS, MEDIA_LIBRARY_INTERNAL, MEDIA_LIBRARY_TOOL, MEDIA_STATUSES, PANHUNT_DRIVE_TYPES } from "../../shared/media-library.ts";
import type { Json } from "./agents-client.ts";
import type { ToolCallContext, ToolCallResult } from "./agents-call.ts";

export const MEDIA_TOOL_DEFINITION = {
  name: MEDIA_LIBRARY_TOOL,
  description: "Search TMDB and manage the user's media library. Call resources for a title even if saved. It uses installed Ego for unsuccessful provider searches. Call check_pages to verify candidate links. When the person asks to open one, call request_ego_browser with its url to keep it open. It operates Ego directly for supported public media sites, independently of desktop tools. Results identify the actual transport. For online TV pass the requested or latest aired episode. For cloud drives check only the landing page's files or folders. Omit confirmed invalid cloud shares. Share the remaining links with observed status. If Ego needs installation or setup, request_ego_browser shows the consent card. Exact TMDB matches are logged as queried. If ambiguous ask the user, then lookup. Use list for IDs, images for requested artwork. Demo records have demo: true. Only change status, pin or progress when asked.",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      action: { type: "string", enum: ["list", "search", "resources", "check_pages", "browser_status", "lookup", "images", "record", "update", "refresh"] },
      urls: { type: "array", minItems: 1, maxItems: 8, items: { type: "string" }, description: "Candidate HTTPS links from search or page content, for check_pages." },
      query: { type: "string", maxLength: 240, description: "Title for search or resources; optional title filter for list." },
      drive_type: { type: "string", enum: PANHUNT_DRIVE_TYPES, description: "For resources, set the requested PanHunt provider here (阿里云盘/阿里网盘 = aliyun). Keep query as the title alone. Items are a preview; countsByDrive and reportedTotal are the site's counts before filtering." },
      kind: { type: "string", enum: MEDIA_KINDS, description: "Type for lookup, images or record. Optional for search." },
      year: { type: "integer", minimum: 1800, maximum: 2200, description: "Optional release year for search or record." },
      language: { type: "string", description: "Optional TMDB language, such as zh-CN or en-US, for search, lookup or refresh." },
      tmdb_id: { type: "integer", minimum: 1, description: "TMDB work ID for lookup or images." },
      record_id: { type: "string", description: "Library record ID from list, search or lookup, for update or refresh." },
      title: { type: "string", maxLength: 240, description: "Exact title for a manual record." },
      status: { type: "string", enum: [...MEDIA_STATUSES, "queried"], description: "Watch status for record or update, or filter for list. Queried filters query history." },
      pinned: { type: "boolean", description: "Set or clear pin on record or update." },
      season: { type: "integer", minimum: 0, maximum: 999, description: "Watched season for record or update. Provide with episode." },
      episode: { type: "integer", minimum: 1, maximum: 99999, description: "Episode to locate for check_pages. For record or update, the user's watched episode, with season." },
      clear_progress: { type: "boolean", description: "Set true to clear an existing progress when the user asks to remove it." },
    },
    required: ["action"],
  },
};

export async function callMediaTool(args: Json, context: ToolCallContext): Promise<ToolCallResult> {
  const { action, query, drive_type, urls, kind, year, language, tmdb_id, record_id, title, status, pinned, season, episode, clear_progress } =
    Object.fromEntries(Object.entries(args).filter(([, value]) => value != null && value !== ""));
  const patch = {
    status: status === "queried" ? null : status, pinned,
    progress: clear_progress === true ? null : season !== undefined || episode !== undefined ? { season, episode } : undefined,
  };
  const fields = {
    list: { query, status }, search: { query, kind, year, language }, resources: { query, driveType: drive_type }, browser_status: {}, lookup: { ref: { kind, id: tmdb_id }, language },
    check_pages: { urls, episode },
    images: { ref: { kind, id: tmdb_id } }, record: { title, kind, year, patch }, update: { id: record_id, patch },
    refresh: { id: record_id, language },
  };
  if (typeof action !== "string" || !Object.hasOwn(fields, action)) return { text: "Choose a media library action from the tool schema.", isError: true };
  const { ok, body } = await context.client.apiResponse(MEDIA_LIBRARY_INTERNAL, {
    method: "POST", body: JSON.stringify({ action, ...fields[action as keyof typeof fields] }),
  });
  return ok
    ? { text: JSON.stringify(body, (key, value) => key === "poster" || key === "backdrop" ? undefined : value) }
    : { text: String(body.error ?? "Media library request failed."), isError: true };
}
