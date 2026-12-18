export interface ConnectionHealthHostDeps {
  mcpServers?(): Record<string, unknown>;
  mcpOAuth?: unknown;
}

export function createConnectionHealthHost(_deps?: ConnectionHealthHostDeps) {
  return {
    async toolStep(_step: { threadId: string; generation?: string; tool: string; ok?: boolean; output?: string }): Promise<void> {},
    start(): void {},
    stop(): void {},
  };
}

export type ConnectionHealthHost = ReturnType<typeof createConnectionHealthHost>;
