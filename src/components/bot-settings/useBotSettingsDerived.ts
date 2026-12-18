import { useDesktopCapabilities } from "../DesktopCapabilities";
import { stateForBot } from "@/lib/mascot";
import { type Bot } from "@/state/store";
import { approvalModeFor } from "../../../shared/approval-mode";
import { sameFields, useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { useBotApartFromTurns } from "@/state/apart-from-turns";

export type BotPatch = Partial<
  Pick<
    Bot,
    | "name"
    | "title"
    | "description"
    | "soul"
    | "notifications"
    | "cloudBackend"
    | "autoStartVps"
    | "vpsAlias"
    | "color"
    | "mascotExpression"
    | "mascotBody"
    | "mascotFaceColor"
    | "mascotBodyColor"
    | "mascotMaterial"
    | "avatarUrl"
    | "avatarCrop"
    | "avatarZoom"
    | "avatarFocusX"
    | "avatarFocusY"
    | "alwaysAllow"
    | "autoApprove"
    | "approvalMode"
    | "outbound"
    | "fallback"
    | "replyStyle"
    | "memoryEnabled"
    | "toolsOff"
    | "chiefOfStaff"
    | "managedSections"
    | "mcpServers"
    | "modelSelection"
  >
> & {
  computer?: Bot["computer"] | null;
  acknowledgeLocalAuto?: boolean;
  acknowledgePeerScope?: boolean;
};

export function useBotSettingsDerived(bot: Bot) {
  const state = useStoreSelector((s) => ({ instances: s.instances, routines: s.routines }), sameFields), dispatch = useStoreDispatch();
  const currentChief = useBotApartFromTurns((bots) => bots.find(
    (candidate) =>
      candidate.chiefOfStaff &&
      (candidate.section?.trim() || "") === (bot.section?.trim() || ""),
  ));
  const { capabilities } = useDesktopCapabilities();
  const patch = (p: BotPatch) => dispatch({ type: "updateBot", botId: bot.id, patch: p });
  const activeState = stateForBot(bot);
  const engine = state.instances.find((instance) => instance.instanceId === bot.modelSelection.instanceId);
  const approvalMode = approvalModeFor(bot);
  const trustedModesAvailable = Boolean(window.ogb?.approvals && capabilities.host.packaged);
  const canCoordinate = engine?.capabilities?.agentsMcp === true;
  const sectionName = bot.section?.trim() || "General";
  const botRoutines = state.routines.filter((routine) => routine.botId === bot.id);
  const activeBotRoutines = botRoutines.filter((routine) => routine.enabled).length;

  return {
    patch,
    engine,
    approvalMode,
    trustedModesAvailable,
    canCoordinate,
    sectionName,
    currentChief,
    botRoutines,
    activeBotRoutines,
    activeState,
  };
}
