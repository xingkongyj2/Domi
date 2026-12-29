import { useSyncExternalStore } from "react";
import { windowPrefChanged } from "./window-pref-changes";

export const NOTIFICATION_SOUNDS_KEY = "omb-notification-sounds";
export const FINISHED_NOTIFICATIONS_KEY = "omb-finished-notifications";
export const REPORT_NOTIFICATIONS_KEY = "omb-report-notifications";

let sessionChoice: boolean | undefined;
let finishedSessionChoice: boolean | undefined;
let reportSessionChoice: boolean | undefined;
const listeners = new Set<() => void>();

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function notificationSoundsEnabled(): boolean {
  if (sessionChoice !== undefined) return sessionChoice;
  try {
    return storage()?.getItem(NOTIFICATION_SOUNDS_KEY) !== "0";
  } catch {
    return true;
  }
}

function notify() {
  for (const listener of listeners) listener();
}

function onStorage(event: StorageEvent) {
  if (event.key !== NOTIFICATION_SOUNDS_KEY && event.key !== FINISHED_NOTIFICATIONS_KEY && event.key !== REPORT_NOTIFICATIONS_KEY && event.key !== null) return;
  if (event.storageArea && event.storageArea !== storage()) return;
  sessionChoice = undefined;
  finishedSessionChoice = undefined;
  reportSessionChoice = undefined;
  notify();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function setNotificationSounds(enabled: boolean): void {
  sessionChoice = enabled;
  try {
    const local = storage();
    const value = enabled ? "1" : "0";
    local?.setItem(NOTIFICATION_SOUNDS_KEY, value);
    if (local?.getItem(NOTIFICATION_SOUNDS_KEY) === value) sessionChoice = undefined;
  } catch {
  }
  notify();
  windowPrefChanged();
}

export function useNotificationSounds(): boolean {
  return useSyncExternalStore(subscribe, notificationSoundsEnabled, () => true);
}

/** Per device: "done" notices only; approvals, questions and warnings always show. */
export function finishedNotificationsEnabled(): boolean {
  if (finishedSessionChoice !== undefined) return finishedSessionChoice;
  try {
    return storage()?.getItem(FINISHED_NOTIFICATIONS_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setFinishedNotifications(enabled: boolean): void {
  finishedSessionChoice = enabled;
  try {
    const local = storage();
    const value = enabled ? "1" : "0";
    local?.setItem(FINISHED_NOTIFICATIONS_KEY, value);
    if (local?.getItem(FINISHED_NOTIFICATIONS_KEY) === value) finishedSessionChoice = undefined;
  } catch {
  }
  notify();
}

export function useFinishedNotifications(): boolean {
  return useSyncExternalStore(subscribe, finishedNotificationsEnabled, () => true);
}

/** Per device: the "done" notices of scheduled routine runs. Until the person sets it, it follows the finished switch. */
export function reportNotificationsEnabled(): boolean {
  if (reportSessionChoice !== undefined) return reportSessionChoice;
  try {
    const saved = storage()?.getItem(REPORT_NOTIFICATIONS_KEY);
    if (saved === "1" || saved === "0") return saved === "1";
  } catch {
  }
  return finishedNotificationsEnabled();
}

export function setReportNotifications(enabled: boolean): void {
  reportSessionChoice = enabled;
  try {
    const local = storage();
    const value = enabled ? "1" : "0";
    local?.setItem(REPORT_NOTIFICATIONS_KEY, value);
    if (local?.getItem(REPORT_NOTIFICATIONS_KEY) === value) reportSessionChoice = undefined;
  } catch {
  }
  notify();
}

export function useReportNotifications(): boolean {
  return useSyncExternalStore(subscribe, reportNotificationsEnabled, () => true);
}
