import type { AutoUpdaterBridge, AutoUpdaterState } from "../../electron/auto-updater.mjs";

export function useAutoUpdater(): {
  bridge: AutoUpdaterBridge | undefined;
  state: AutoUpdaterState | null;
  remainingSeconds: number | null;
} {
  return { bridge: undefined, state: null, remainingSeconds: null };
}
