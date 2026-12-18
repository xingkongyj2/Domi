import { randomUUID } from "node:crypto";
import { z } from "zod";

import {
  CREDENTIAL_TARGETS,
  CUSTOM_SECRET_LABEL_MAX,
  CUSTOM_SECRET_REASON_MAX,
  CUSTOM_SECRET_TARGET,
  SECRET_DELIVERIES,
  credentialIsConfigured,
  isCredentialTargetId,
  isPendingCredentialRequest,
  isPendingCustomSecretRequest,
  isProviderCredentialTarget,
  type CredentialTargetId,
  type SecretDelivery,
} from "../../shared/credential-request.ts";
import type { SecretRequestCardData } from "../../shared/wire.ts";
import type { AppConfig } from "../config.ts";
import { serverLine } from "../server-lines.ts";
import type { BotRecord, GroupRecord, Message, Store } from "../store.ts";
import { userError } from "../user-errors.ts";

const HOSTED_PROVIDER_SETTINGS_ERROR = "AI provider settings are managed by this workspace.";

export const phoneSecretEnvelopeSchema = z.object({
  threadId: z.string(),
  target: z.string(),
  requestKey: z.string(),
  ciphertext: z.string().optional(),
  enc: z.string().optional(),
  deviceId: z.string().optional(),
}).passthrough();

export type SavedSecret = { ref: string } | { file: string };
export interface VaultChoice { id: string; name: string }

export interface SecretCardsDeps {
  store: Pick<Store, "activePath" | "appendMessage" | "patchMessage" | "messagesFor" | "botByThread" | "groupByThread" | "onChange">;
  cfg: AppConfig;
  connectorThread(botId: string, threadId: string): { bot: BotRecord; group: GroupRecord | undefined } | null;
  answerCardNode(threadId: string, messageId: string, text: string): boolean;
  followCard(threadId: string, from: string, to: string): void;
  dataDir: string;
  providerKeysRefused: boolean;
  layerFolder(botId: string, threadId: string): string;
  threadLanguage?(threadId: string): string | undefined;
}

export type SecretCards = ReturnType<typeof createSecretCards>;

const credentialUpdateText = (label: string, outcome: "provided" | "dismissed"): string => outcome === "provided"
  ? `Domi credential update: the user securely provided ${label}. Continue the task that paused for it. You do not receive the secret and must not ask them to paste it into chat.`
  : `Domi credential update: the user declined to provide ${label}. Continue without it if possible, or briefly explain the limitation. Do not ask them to paste it into chat.`;

export function savedSecretText(label: string, saved: SavedSecret | null): string {
  if (!saved) return `The person saved ${label}, but it expired or Domi restarted before you used it. Ask again with request_credential if you still need it.`;
  if ("ref" in saved) {
    return `The person saved ${label} as ${saved.ref}.`;
  }
  return `The person saved ${label} to the file ${saved.file}.`;
}

function deliveryNote(botName: string, delivery: SecretDelivery, language: string | undefined): string {
  return `${serverLine(language, delivery === "file" ? "server.connect.secretFile" : "server.connect.secretRef", { bot: botName })} ${serverLine(language, "server.connect.secretKept", { bot: botName })}`;
}

function customRequest(body: Record<string, unknown>): { label: string; reason: string; placeholder: string; delivery: SecretDelivery; replace: boolean } | { error: string } {
  const text = (value: unknown, max: number) => typeof value === "string"
    ? [...value].map((ch) => (ch.charCodeAt(0) < 0x20 || ch === "\u007f" ? " " : ch)).join("").trim().slice(0, max)
    : "";
  const label = text(body.label, CUSTOM_SECRET_LABEL_MAX);
  const reason = text(body.reason, CUSTOM_SECRET_REASON_MAX);
  if (!label) return { error: "request_credential needs credential_id for a key Domi keeps, or label for any other secret." };
  if (!reason) return { error: "request_credential needs reason: one short line on what the secret is for and where the person finds it." };
  if (!SECRET_DELIVERIES.includes(body.delivery as SecretDelivery)) {
    return { error: "request_credential needs delivery: ref for Domi's own tools, or file for your own commands." };
  }
  return { label, reason, placeholder: text(body.placeholder, CUSTOM_SECRET_LABEL_MAX), delivery: body.delivery as SecretDelivery, replace: body.replace === true };
}

export function createSecretCards(deps: SecretCardsDeps) {
  const { store, cfg, connectorThread, answerCardNode } = deps;

  const custom = (secret: SecretRequestCardData): boolean => secret.target === CUSTOM_SECRET_TARGET;
  const secretSaved = (secret: SecretRequestCardData): boolean =>
    secret.target === CUSTOM_SECRET_TARGET ? secret.savedAt !== undefined : credentialIsConfigured(cfg, secret.target);

  function updateText(_messageId: string, secret: SecretRequestCardData, outcome: "provided" | "dismissed"): string {
    if (!custom(secret)) return credentialUpdateText(secret.label, outcome);
    return outcome === "provided"
      ? `Domi secret update: ${savedSecretText(secret.label, null)} Continue the task that paused for it.`
      : `Domi secret update: the person declined to provide ${secret.label}. Continue without it if you can, or say briefly what you cannot do. Do not ask for it in chat.`;
  }

  function saveCustomSecret(_botId: string, _threadId: string, _messageId: string, _raw: unknown): { status: number; body: Record<string, unknown> } {
    return { status: 409, body: { error: "Custom secret vault is not enabled in this build." } };
  }

  async function useSavedSecret(_botId: string, _threadId: string, _messageId: string, _itemId: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
    return { status: 404, body: { ...userError("serverError.secret.unavailableLower") } };
  }

  function phoneSecretSubmissionKey(threadId: string, messageId: string, requestKey: string): string {
    return `${threadId}:${messageId}:${requestKey}`;
  }

  function credentialDesktopHandoff(label: string, language: string | undefined): string {
    return serverLine(language, "server.connect.secretHandoff", { label });
  }

  function secretMessage(botId: string, threadId: string, messageId: string): Message | null {
    const owner = connectorThread(botId, threadId);
    if (!owner) return null;
    const message = store.activePath(threadId).find((candidate) => candidate.id === messageId);
    if (owner.group && message?.from?.botId !== botId) return null;
    return message?.kind === "secret" && message.secret ? message : null;
  }

  function currentSecretState(botId: string, threadId: string, messageId: string) {
    const message = secretMessage(botId, threadId, messageId);
    if (!message?.secret) return null;
    return {
      provided: message.secret.provided === true,
      resumed: message.secret.resumed === true,
    };
  }

  function resumeSecretCard(botId: string, threadId: string, messageId: string, outcome: "provided" | "dismissed") {
    const message = secretMessage(botId, threadId, messageId);
    if (!message?.secret) return false;
    if (message.secret.resumed) return true;
    const resumed = answerCardNode(threadId, messageId, updateText(message.id, message.secret, outcome));
    store.patchMessage(threadId, message.id, {
      secret: {
        ...message.secret,
        provided: outcome === "provided" ? true : message.secret.provided,
        dismissed: outcome === "dismissed" ? true : message.secret.dismissed,
        ...(resumed ? { resumed: true, error: undefined } : {}),
      },
    });
    return true;
  }

  async function provideSecretFromPhone(_context: unknown, _authenticatedDeviceId: string): Promise<{ provided: boolean; resumed: boolean }> {
    throw Object.assign(new Error("Phone secret entry is not available in this build."), { status: 409 });
  }

  async function requestCredential(from: BotRecord, fromThreadId: string, body: Record<string, unknown>): Promise<{ status: number; body: Record<string, unknown> }> {
    const owner = connectorThread(from.id, fromThreadId);
    if (!owner) return { status: 404, body: { error: "Unknown conversation" } };
    const rawId = typeof body.credentialId === "string" ? body.credentialId.trim() : typeof body.credential_id === "string" ? body.credential_id.trim() : "";
    if (!rawId) return requestCustomSecret(from, fromThreadId, Boolean(owner.group), body);
    if (!isCredentialTargetId(rawId)) return { status: 400, body: { error: `Unknown credential_id "${rawId}".` } };
    const credentialId: CredentialTargetId = rawId;
    if (deps.providerKeysRefused && isProviderCredentialTarget(credentialId)) {
      return { status: 403, body: { error: HOSTED_PROVIDER_SETTINGS_ERROR } };
    }
    const target = CREDENTIAL_TARGETS[credentialId];
    if (credentialIsConfigured(cfg, credentialId)) {
      return { status: 200, body: { alreadyConfigured: true, label: target.label } };
    }
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, CUSTOM_SECRET_REASON_MAX) : "";
    const language = deps.threadLanguage?.(fromThreadId);
    const message = store.appendMessage(fromThreadId, {
      role: "bot",
      kind: "secret",
      text: credentialDesktopHandoff(target.label, language),
      ...(owner.group ? { from: { botId: from.id, name: from.name, color: from.color } } : {}),
      secret: {
        target: credentialId,
        label: target.label,
        description: `${reason ? `${target.description} ${reason}` : target.description} ${serverLine(language, "server.connect.secretNeverRead", { bot: from.name })}`,
        placeholder: target.placeholder,
        helpUrl: target.helpUrl,
        requestKey: randomUUID(),
      },
    });
    for (const prior of store.activePath(fromThreadId)) {
      if (prior.id === message.id) continue;
      if (!prior.secret || !isPendingCredentialRequest(prior, credentialId, from.id, Boolean(owner.group))) continue;
      store.patchMessage(fromThreadId, prior.id, { secret: { ...prior.secret, superseded: true } });
      deps.followCard(fromThreadId, prior.id, message.id);
    }
    return { status: 201, body: { messageId: message.id, label: target.label } };
  }

  async function requestCustomSecret(from: BotRecord, threadId: string, room: boolean, body: Record<string, unknown>): Promise<{ status: number; body: Record<string, unknown> }> {
    const asked = customRequest(body);
    if ("error" in asked) return { status: 400, body: asked };
    const path = store.activePath(threadId);
    const language = deps.threadLanguage?.(threadId);
    const message = store.appendMessage(threadId, {
      role: "bot",
      kind: "secret",
      text: credentialDesktopHandoff(asked.label, language),
      ...(room ? { from: { botId: from.id, name: from.name, color: from.color } } : {}),
      secret: {
        target: CUSTOM_SECRET_TARGET,
        label: asked.label,
        description: `${asked.reason} ${deliveryNote(from.name, asked.delivery, language)}`,
        reason: asked.reason,
        placeholder: asked.placeholder,
        helpUrl: "",
        delivery: asked.delivery,
        requestKey: randomUUID(),
      },
    });
    for (const prior of path) {
      if (!prior.secret || !isPendingCustomSecretRequest(prior, asked.label, from.id, room)) continue;
      store.patchMessage(threadId, prior.id, { secret: { ...prior.secret, superseded: true } });
      deps.followCard(threadId, prior.id, message.id);
    }
    return { status: 201, body: { messageId: message.id, label: asked.label, delivery: asked.delivery } };
  }

  return {
    phoneSecretSubmissionKey, secretMessage, currentSecretState, resumeSecretCard, provideSecretFromPhone, requestCredential, saveCustomSecret,
    secretSaved, updateText, useSavedSecret,
    savedChoices: (_botId: string, _threadId: string, _messageId: string): VaultChoice[] => [],
  };
}
