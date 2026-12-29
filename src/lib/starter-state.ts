import { APP_LIMITS } from "../../shared/app";
import { peekInitialSession } from "./session";

export function starterState(id: string, method: string, params: Record<string, unknown>) {
  const viewer = peekInitialSession();
  const scope = viewer?.kind === "session" ? viewer.id : "local";
  const key = `domi.website.state.${encodeURIComponent(scope)}.${id}`;
  const saved = new Map<string, unknown>(JSON.parse(localStorage.getItem(key) ?? "[]"));
  if (method === "mausbot/state/keys") return { keys: [...saved.keys()] };
  const name = params.key;
  if (typeof name !== "string" || !name || name.length > APP_LIMITS.pageStateKeyChars) throw new Error("Invalid page state key");
  if (method === "mausbot/state/get") return { value: saved.get(name) };
  if (method !== "mausbot/state/set") throw new Error("Unknown page state method");
  const bytes = (text: string) => new TextEncoder().encode(text).length;
  if (params.value === undefined) saved.delete(name);
  else {
    if (bytes(JSON.stringify(params.value)) > APP_LIMITS.pageStateValueBytes) throw new Error("Page state value too large");
    saved.set(name, params.value);
  }
  const encoded = JSON.stringify([...saved]);
  if (saved.size > APP_LIMITS.pageStateKeys || bytes(encoded) > APP_LIMITS.pageStateBytes) throw new Error("Page state full");
  localStorage.setItem(key, encoded);
  return {};
}
