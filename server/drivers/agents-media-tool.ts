import { MEDIA_KINDS, MEDIA_LIBRARY_INTERNAL, MEDIA_LIBRARY_TOOL, MEDIA_STATUSES } from "../../shared/media-library.ts";
import type { Json } from "./agents-client.ts";
import type { ToolCallContext, ToolCallResult } from "./agents-call.ts";

export const MEDIA_TOOL_DEFINITION = {
  name: MEDIA_LIBRARY_TOOL,
  description: "Search TMDB and manage this assistant's media library in the user's direct conversation. When the user looks up a named title or says they want to watch it, call resources in that turn by default, even if the title is already in the library. It returns candidates from Projext and PanHunt and the local Ego Browser status. Use browser_status to refresh that status without searching again. If Ego is needed, ask permission to install it when notInstalled, or to use it for this task when available. Wait for the user's answer. Verify playback before recommending a candidate. One exact TMDB search match is logged as queried. If ambiguous, ask the user to select, then lookup. Use list to find existing record IDs. Record can create a manual entry when online metadata is unavailable. Demo records are marked demo: true. Only change watch status, pin or episode progress when the user indicates it.",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      action: { type: "string", enum: ["list", "search", "resources", "browser_status", "lookup", "images", "record", "update", "refresh"] },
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
      episode: { type: "integer", minimum: 1, maximum: 99999, description: "Last episode the user watched. Provide with season." },
      clear_progress: { type: "boolean", description: "Set true to clear an existing progress when the user asks to remove it." },
    },
    required: ["action"],
  },
};

export async function callMediaTool(args: Json, context: ToolCallContext): Promise<ToolCallResult> {
  const { action, query, kind, year, language, tmdb_id, record_id, title, status, pinned, season, episode, clear_progress } =
    Object.fromEntries(Object.entries(args).filter(([, value]) => value != null && value !== ""));
  const patch = {
    status: status === "queried" ? null : status, pinned,
    progress: clear_progress === true ? null : season !== undefined || episode !== undefined ? { season, episode } : undefined,
  };
  const fields = {
    list: { query, status }, search: { query, kind, year, language }, resources: { query }, browser_status: {}, lookup: { ref: { kind, id: tmdb_id }, language },
    images: { ref: { kind, id: tmdb_id } }, record: { title, kind, year, patch }, update: { id: record_id, patch },
    refresh: { id: record_id, language },
  };
  if (typeof action !== "string" || !Object.hasOwn(fields, action)) return { text: "Choose a media library action from the tool schema.", isError: true };
  const { ok, body } = await context.client.apiResponse(MEDIA_LIBRARY_INTERNAL, {
    method: "POST", body: JSON.stringify({ action, ...fields[action as keyof typeof fields] }),
  });
  return ok ? { text: JSON.stringify(body) } : { text: String(body.error ?? "Media library request failed."), isError: true };
}
