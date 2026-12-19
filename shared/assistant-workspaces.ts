export const MOVIE_ASSISTANT_ID = "movie-finder";

export const ASSISTANT_WORKSPACES = {
  [MOVIE_ASSISTANT_ID]: { page: "media" },
} as const;

export type MarketWorkspaceAssistantId = keyof typeof ASSISTANT_WORKSPACES;

export function marketWorkspaceAssistantId(value: unknown): MarketWorkspaceAssistantId | undefined {
  return typeof value === "string" && Object.hasOwn(ASSISTANT_WORKSPACES, value)
    ? value as MarketWorkspaceAssistantId
    : undefined;
}

export function workspaceAssistantFor(bot: { marketAssistantId?: MarketWorkspaceAssistantId; soul?: string; hidden?: boolean }): MarketWorkspaceAssistantId | undefined {
  if (bot.hidden) return undefined;
  return marketWorkspaceAssistantId(bot.marketAssistantId) ??
    (bot.soul?.includes("你是「影视资源官」") && bot.soul.includes("media-resource-search") ? MOVIE_ASSISTANT_ID : undefined);
}
