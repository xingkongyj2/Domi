// OMB's own timing of each agents tool call, sent to the harness before the call's answer goes back to the engine, so the
// receipt is in the turn before the engine can end it and the trace shows the server's measure on every engine. A lost
// receipt costs only the timing, never the call.
import type { Json } from "./agents-client.ts";
import type { ToolCallContext } from "./agents-call.ts";

/** Usage traces are disabled; tool timing receipts are a no-op. */
export async function sendToolReceipt(_context: Pick<ToolCallContext, "client">, _name: string, _args: Json, _startedAt: number, _outcome: { ok: boolean; error?: string }): Promise<void> {}
