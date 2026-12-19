import { MEDIA_KINDS, MEDIA_LIBRARY_INTERNAL, MEDIA_LIBRARY_TOOL, MEDIA_STATUSES } from "../../shared/media-library.ts";
import type { Json } from "./agents-client.ts";
import type { ToolCallContext, ToolCallResult } from "./agents-call.ts";

export const MEDIA_TOOL_DEFINITION = {
  name: MEDIA_LIBRARY_TOOL,
  description: "Search TMDB and manage this assistant's media library in the user's direct conversation. When asked about a title, call resources even if saved, then check_pages on relevant links. For online TV pages, pass the requested or latest aired episode and prioritize listings for it. For cloud drives only check whether shared files or folders are still listed on the landing page. Share candidate links with their observed status. Use request_ego_browser for dynamic pages. One exact TMDB match is logged as queried. If ambiguous ask the user, then lookup. Use list for record IDs and images only for requested artwork. Record can create a manual entry. Demo records have demo: true. Only change status, pin or progress when the user indicates it.",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      action: { type: "string", enum: ["list", "search", "resources", "check_pages", "browser_status", "lookup", "images", "record", "update", "refresh"] },
      urls: { type: "array", minItems: 1, maxItems: 8, items: { type: "string" }, description: "Candidate HTTPS links from search or page content, for check_pages." },
      query: { type: "string", maxLength: 240, description: "Title for search or resources; optional title filter for list." },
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
  const { action, query, urls, kind, year, language, tmdb_id, record_id, title, status, pinned, season, episode, clear_progress } =
    Object.fromEntries(Object.entries(args).filter(([, value]) => value != null && value !== ""));
  const patch = {
    status: status === "queried" ? null : status, pinned,
    progress: clear_progress === true ? null : season !== undefined || episode !== undefined ? { season, episode } : undefined,
  };
  const fields = {
    list: { query, status }, search: { query, kind, year, language }, resources: { query }, browser_status: {}, lookup: { ref: { kind, id: tmdb_id }, language },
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
