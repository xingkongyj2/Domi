import { APPROVAL_MODES, type ApprovalMode, supportsApprovalMode as driverKindSupportsApprovalMode } from "../shared/approval-mode.ts";
import { availableTools, type CatalogProfile } from "./drivers/agents-catalog.ts";
import type { ModelSelection } from "./contracts.ts";

export interface DriverCapabilities {
  driverKind: string | undefined;
  agentsMcp: boolean;
}

const ENVELOPE: CatalogProfile = {
  skillAuthoring: true,
  sharedComputers: true,
  voiceNotes: true,
  computerSelection: true,
  cloudHome: false,
  localVm: true,
  chief: true,
  botId: "",
};

const approvalLabels: Record<ApprovalMode, string> = {
  ask: "每次询问", edits: "自动接受编辑", auto: "代我审批", full: "完全访问", custom: "自定义",
};

export function harnessCapabilityLines(from: DriverCapabilities | undefined, to: DriverCapabilities | undefined): string[] {
  if (!from || !to) return [];
  const lines: string[] = [];
  if (from.agentsMcp !== to.agentsMcp) {
    const names = availableTools(ENVELOPE).map((tool) => tool.name);
    const coordination = ["coordinate_bots", "assignment_status"].filter((name) => names.includes(name));
    const tools = `共 ${names.length} 项工具，包括 ${coordination.join("、")}。`;
    lines.push(to.agentsMcp ? `将获得队友协作和团队工具权限，${tools}` : `将失去队友协作和全部团队工具权限，${tools}`);
  }
  if (from.driverKind !== to.driverKind) {
    const lost = APPROVAL_MODES.filter((mode) => driverKindSupportsApprovalMode(from.driverKind, mode) && !driverKindSupportsApprovalMode(to.driverKind, mode));
    const gained = APPROVAL_MODES.filter((mode) => !driverKindSupportsApprovalMode(from.driverKind, mode) && driverKindSupportsApprovalMode(to.driverKind, mode));
    if (lost.length) lines.push(`将移除审批级别：${lost.map((mode) => approvalLabels[mode]).join("、")}。`);
    if (gained.length) lines.push(`将新增审批级别：${gained.map((mode) => approvalLabels[mode]).join("、")}。`);
  }
  return lines;
}

export type ApprovalModeRegistry = {
  cliTarget(instanceId: string): { driverKind: string } | null;
};

export type ApprovalModeTarget =
  | { driverKind: string | undefined }
  | ModelSelection
  | undefined;

export function createApprovalModeSupport(registry: ApprovalModeRegistry) {
  return function supportsApprovalMode(target: ApprovalModeTarget, mode: ApprovalMode): boolean {
    const driverKind = target === undefined
      ? undefined
      : "driverKind" in target
        ? target.driverKind
        : registry.cliTarget(target.instanceId)?.driverKind;
    return driverKindSupportsApprovalMode(driverKind, mode);
  };
}
