import { allowsTool, type ToolScope } from "../../shared/tool-scope.ts";
import type { SendTurnInput } from "../contracts.ts";
import { gateServer } from "../mcp-gate-config.ts";
import { shellOff } from "./shell-off.ts";

export const EGO_BROWSER_TOOLS: ReadonlySet<string> = new Set(["space_open", "code_run", "code_poll", "code_kill", "device_skill"]);

export function canUseEgo(scope: ToolScope | undefined) {
  return ["space_open", "code_run"].every(name => allowsTool(scope, { kind: "mcp", server: "ego", name }));
}

export function egoCliServer(turn: SendTurnInput, configEnvName?: string) {
  const server = turn.integrations?.ego;
  if (!server || shellOff(turn) || !canUseEgo(turn.toolScope)) return null;
  const allow = [...EGO_BROWSER_TOOLS].filter(name => allowsTool(turn.toolScope, { kind: "mcp", server: "ego", name }))
    .map(name => `mcp:ego:${name}`);
  return gateServer({
    name: "ego", server, threadId: turn.threadId, budget: 0,
    toolScope: { allow }, nodeEnv: { ELECTRON_RUN_AS_NODE: "1" }, configEnvName,
  });
}
