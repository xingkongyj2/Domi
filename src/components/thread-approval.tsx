import { type ComponentProps, type ReactNode } from "react";

import type { Bot } from "@/state/store";
import { useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { approvalModeFor, type ApprovalMode } from "../../shared/approval-mode";
import type { ApprovalModeSelector } from "./ApprovalModeSelector";
import { useDesktopCapabilities } from "./DesktopCapabilities";

export type ApprovalChoice = ComponentProps<typeof ApprovalModeSelector>;

export function useThreadApproval(bot: Bot | undefined): { choice: ApprovalChoice | undefined; dialogs: ReactNode } {
  const dispatch = useStoreDispatch(), instances = useStoreSelector((state) => state.instances);
  const { capabilities } = useDesktopCapabilities();
  const engine = bot ? instances.find((instance) => instance.instanceId === bot.modelSelection.instanceId) : undefined;
  const trusted = Boolean(window.ogb?.approvals && capabilities.host.packaged);
  const onSelect = (mode: ApprovalMode) => {
    if (!bot || mode === approvalModeFor(bot)) return;
    if (mode === "custom" && !trusted) return;
    dispatch({ type: "updateTask", botId: bot.id, threadId: bot.threadId, patch: { approvalMode: mode } });
  };
  const choice: ApprovalChoice | undefined = bot && engine ? {
    approvalMode: bot.approvalMode,
    autoApprove: bot.autoApprove,
    providerName: engine.displayName,
    driverKind: engine.driverKind,
    onSelect,
    busy: Boolean(bot.busy),
    trustedModesAvailable: trusted,
  } : undefined;
  return { choice, dialogs: null };
}
