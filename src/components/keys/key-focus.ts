import { useSyncExternalStore } from "react";
import type { Action, InstanceInfo } from "@/state/store";
import type { KeyId } from "./key-catalog";

const INSTANCE_KEYS: Readonly<Record<string, KeyId>> = {
  claudeApi: "anthropic", deepseek: "deepseek", qwenApi: "qwenApi", openaiCompat: "openaiCompat",
};

export function keyForInstance(instanceId: string | undefined): KeyId | undefined {
  return instanceId ? INSTANCE_KEYS[instanceId] : undefined;
}

export const openKeysFor = (instance?: Pick<InstanceInfo, "instanceId" | "driverKind">) =>
  openKeySettings(instance ? keyForInstance(instance.instanceId) ?? (instance.driverKind === "openai-compat" ? "openaiCompat" : undefined) : undefined);

export function openSetupFor(instance?: Pick<InstanceInfo, "instanceId" | "driverKind" | "access">): Action {
  const key = instance ? keyForInstance(instance.instanceId) ?? (instance.driverKind === "openai-compat" ? "openaiCompat" : undefined) : undefined;
  if (key || instance?.access === "api") return openKeySettings(key);
  const cli = instance?.driverKind === "kimiAgent" || instance?.driverKind === "qwenAgent"
    || (instance?.driverKind === "codex" && !instance.instanceId.startsWith("chatgpt"));
  return { type: "toggleAppSettings", open: true, section: "engines", ...(cli ? { anchor: "cli-providers" } : {}) };
}

export interface KeyFocusRequest { id?: KeyId; row?: KeyId; nonce: number }

const OPEN_KEYS = { type: "toggleAppSettings", open: true, section: "connections" } as const satisfies Action;

let latest: KeyFocusRequest | null = null;
let nonce = 0;
const watchers = new Set<() => void>();

function publish(next: KeyFocusRequest | null) {
  latest = next;
  for (const watch of Array.from(watchers)) watch();
}

export function openKeySettings(id?: KeyId, purpose?: KeyId): typeof OPEN_KEYS {
  requestKeyFocus(id, purpose);
  return OPEN_KEYS;
}

export function requestKeyFocus(id?: KeyId, purpose?: KeyId): void {
  nonce += 1;
  publish(id ? { id, row: purpose ?? id, nonce } : { nonce });
}

export function finishKeyFocus(request: KeyFocusRequest) {
  if (latest?.nonce === request.nonce) publish(null);
}

function subscribe(watch: () => void) {
  watchers.add(watch);
  return () => { watchers.delete(watch); };
}

const snapshot = () => latest;

export function useKeyFocus(): KeyFocusRequest | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
