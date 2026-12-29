import { workspaceAssistantFor } from "../../shared/assistant-workspaces";
import type { Action, AppState } from "./store";

const listeners = new Set<(botId: string) => void>();

export function assistantWorkspaceChanged(botId: string) {
  for (const listener of listeners) listener(botId);
}

export function onAssistantWorkspaceChanged(listener: (botId: string) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

type UtilityViewAction = Extract<Action, { type: "showAssistantWorkspace" | "showWebPanel" | "showSkillBurgers" | "showNotes" | "showTodos" | "showWebsites" }>;

const utilityViews = {
  showAssistantWorkspace: "assistant-workspace", showWebPanel: "web-panel", showSkillBurgers: "skill-burgers", showNotes: "notes", showTodos: "todos", showWebsites: "websites",
} as const;

export function openUtilityView(state: AppState, action: UtilityViewAction): AppState {
  const selectedId = action.type === "showAssistantWorkspace" ? action.botId : state.selectedId;
  if (action.type === "showAssistantWorkspace" && !state.bots.some((bot) => bot.id === selectedId && workspaceAssistantFor(bot))) return state;
  const activeView = utilityViews[action.type];
  const parkDraft = activeView === "assistant-workspace" && state.newChat && state.newChat.botId !== selectedId;
  return {
    ...state, activeView, selectedId,
    ...(parkDraft ? { newChat: null, parkedNewChat: state.newChat } : {}),
    websiteId: action.type === "showWebsites" ? action.id : undefined,
    webPanelId: action.type === "showWebPanel" ? action.id : state.webPanelId,
    forkPanel: activeView === "web-panel" || activeView === "skill-burgers" ? state.forkPanel : null,
    settingsOpen: false, settingsBotId: null, computerOpen: false, inspectorOpen: false, activityOpen: false,
    appSettingsOpen: false, mcpServersOpen: false,
  };
}
