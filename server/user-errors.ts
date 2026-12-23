import { catalogSection } from "../shared/app-copy.ts";
import { redactParams } from "../shared/redact.ts";
import { formatServerText, type ServerErrorBody, type ServerTextParams } from "../shared/server-text.ts";

export const USER_ERROR = catalogSection("serverError.");

export type UserErrorKey = keyof typeof USER_ERROR;

export type UserError = { error: string; errorKey: UserErrorKey; errorParams?: ServerTextParams };

/** Security invariant: params are scrubbed like the message they fill, so a secret survives in neither. */
export function userError(key: UserErrorKey, params?: ServerTextParams): UserError {
  const safe = params && redactParams(params);
  return { error: formatServerText(USER_ERROR[key], safe), errorKey: key, ...(safe ? { errorParams: safe } : {}) };
}

export function userErrorThrown(key: UserErrorKey, params?: ServerTextParams): Error {
  const { error, ...fields } = userError(key, params);
  return Object.assign(new Error(error), fields);
}

export function userErrorFields(value: unknown): Pick<ServerErrorBody, "errorKey" | "errorParams"> {
  const { errorKey, errorParams } = Object(value) as { errorKey?: unknown; errorParams?: unknown };
  if (typeof errorKey !== "string" || !Object.hasOwn(USER_ERROR, errorKey)) return {};
  const params = errorParams && typeof errorParams === "object" && !Array.isArray(errorParams)
    ? redactParams(errorParams as ServerTextParams) : undefined;
  return { errorKey, ...(params ? { errorParams: params } : {}) };
}

/** A refusal from another module, with its language-pack key when it is one of these lines word for word. */
export function refusalText(error: string): ServerErrorBody {
  const key = (Object.keys(USER_ERROR) as UserErrorKey[]).find((candidate) => USER_ERROR[candidate] === error);
  return key ? userError(key) : { error };
}

export function refusalBody(refusal: { error: string; errorKey?: string; errorParams?: ServerTextParams }): ServerErrorBody {
  return { error: refusal.error, ...userErrorFields(refusal) };
}
