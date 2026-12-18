// Which place a tool call touched, read from its name alone, the same way on
// the server and in the renderer. Names arrive namespaced
// (`mcp__computer__click`, `computer__click`), prefixed (`computer_click`) or
// bare (`click`).

export const SCREEN_TOUCHING_TOOLS: ReadonlySet<string> = new Set([
  // cloud boat / remote computer
  "screenshot", "click", "type_text", "press_key", "key_press", "scroll", "computer_batch", "open_url", "browser_click", "browser_fill",
  // Cua Driver (local Mac, Local VM, VPS)
  "double_click", "right_click", "drag", "hotkey", "move_cursor", "launch_app", "bring_to_front", "zoom",
]);

// Legacy MCP namespaces, or a desktop server__tool name under the MCP_NAME rule.
export const TOOL_NAMESPACE = /^(?:mcp__.+?|[a-z][a-z0-9_-]{0,31})__/;

/** The same tool reaches the poke site as `mcp__computer__click`,
 * `computer__click`, bare `click`, or pi's `computer_click`. A single-underscore
 * server prefix is stripped at most once, so pi's `computer_computer_exec`
 * lands on `computer_exec` (still a shell) and never on a bare `exec`. */
export function screenTouchingTool(toolName: string): boolean {
  const bare = toolName.toLowerCase().replace(TOOL_NAMESPACE, "");
  return SCREEN_TOUCHING_TOOLS.has(bare) || SCREEN_TOUCHING_TOOLS.has(bare.replace(/^computer_/, ""));
}

export function toolSurfaceKind(toolName: string): "computer" | null {
  const name = toolName.toLowerCase();
  if (name.startsWith("mcp__computer__") || name.startsWith("computer__") || name.startsWith("computer_")) return "computer";
  const bare = name.replace(TOOL_NAMESPACE, "");
  if (bare === "browser_click" || bare === "browser_fill") return "computer";
  return SCREEN_TOUCHING_TOOLS.has(bare) ? "computer" : null;
}
