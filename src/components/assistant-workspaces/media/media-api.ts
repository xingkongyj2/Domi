import { useCallback, useEffect, useState } from "react";
import { MEDIA_LIBRARY_MODULE, type MediaCommand, type MediaLibrarySnapshot } from "../../../../shared/media-library";
import { activeLocale, t } from "@/lib/i18n";
import { ApiError, api } from "@/state/api";
import { onAssistantWorkspaceChanged } from "@/state/assistant-workspaces";

const errors = {
  conflict: "mediaLibrary.error.conflict",
  disconnected: "mediaLibrary.error.disconnected",
  forbidden: "mediaLibrary.error.forbidden",
  full: "mediaLibrary.error.full",
  invalid: "mediaLibrary.error.invalid",
  invalidToken: "mediaLibrary.error.invalidToken",
  missing: "mediaLibrary.error.missing",
  rateLimited: "mediaLibrary.error.rateLimited",
  unavailable: "mediaLibrary.error.unavailable",
} as const;

export function mediaError(error: unknown) {
  const code = error instanceof ApiError ? error.body?.code : undefined;
  return t(typeof code === "string" && Object.hasOwn(errors, code) ? errors[code as keyof typeof errors] : "mediaLibrary.error.request");
}

const endpoint = (botId: string) => MEDIA_LIBRARY_MODULE + "/" + encodeURIComponent(botId);

export function mediaCommand<T>(botId: string, command: MediaCommand) {
  return api<T>(endpoint(botId) + "/query", { method: "POST", body: JSON.stringify(command), timeoutMs: 20_000 });
}

export function mediaConnection(botId: string, token: string | null) {
  return api<{ connected: boolean }>(endpoint(botId) + "/tmdb", token
    ? { method: "POST", body: JSON.stringify({ token }), timeoutMs: 12_000 }
    : { method: "DELETE" });
}

export function useMediaLibrary(botId: string) {
  const [snapshot, setSnapshot] = useState<MediaLibrarySnapshot | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((value) => value + 1), []);
  useEffect(() => onAssistantWorkspaceChanged((id) => { if (id === botId) refresh(); }), [botId, refresh]);
  useEffect(() => {
    const controller = new AbortController();
    void api<MediaLibrarySnapshot>(endpoint(botId) + "/query", { signal: controller.signal, timeoutMs: 10_000 }).then(
      (result) => {
        if (controller.signal.aborted) return;
        setSnapshot(result);
        setError(null);
      },
      (cause: unknown) => { if (!controller.signal.aborted) setError(cause); },
    );
    return () => controller.abort();
  }, [botId, version]);
  useEffect(() => {
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);
  return { snapshot, error, refresh };
}

export function tmdbLanguage() {
  const tag = activeLocale().toLowerCase();
  if (tag.startsWith("zh")) return tag.includes("tw") || tag.includes("hant") ? "zh-TW" : "zh-CN";
  const base = tag.split("-")[0];
  return base && /^[a-z]{2}$/.test(base) ? base : "en-US";
}
