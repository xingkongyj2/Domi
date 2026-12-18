export interface SavedServer {
  id: string;
  kind?: "local" | "remote";
  name: string;
  origin?: string;
  dataDir?: string;
  missing?: boolean;
  color?: string;
}

export const byHand = (entry: SavedServer) => entry.kind !== "local" && Boolean(entry.origin);
