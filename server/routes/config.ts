import {
  changedInstanceIds,
  engineLaunches,
  loadConfig,
  saveConfig,
  syncCredentialEnv,
  type AppConfig,
} from "../config.ts";
import type { InstanceConfigMap, ModelSelection } from "../contracts.ts";
import { fromPairedDevice, ownerOrAdmin, type RequestAuth } from "../request-auth.ts";
import { parseConfigPatchForPerson } from "../decider/config-errors.ts";
import { DECIDER_KEY_ERROR, deciderIncludedHere, deciderPatchKey, deciderSavePatch, deciderBorrowedKey, type Decider } from "../decider/index.ts";
import type { ProviderRegistry } from "../harness/registry.ts";
import { forgetKey } from "../key-rejections.ts";
import { isPhoneKeyPatch, PROVIDER_KEY_KINDS } from "../provider-key-check.ts";
import { normalizeAndValidateApiUrl } from "../api-connection-test.ts";
import { parseSkillMd } from "../skills.ts";
import type { Store } from "../store.ts";
import { refusalBody, userError } from "../user-errors.ts";
import type { ServerErrorBody } from "../../shared/server-text.ts";
import { patchMayChangeEngineStatus } from "./config-engine-effect.ts";
import { PASS, type RouteHandler } from "./table.ts";

export interface BusyFlag {
  get(): boolean;
  set(busy: boolean): void;
}

export type RemoteComputerProvider = "box" | "vps";

export type ModelSelectionCheck = { ok: true; selection: ModelSelection } | ({ ok: false; status: number } & ServerErrorBody);

export type ConfigStatus = Record<string, unknown>;

export interface ConfigRouteDeps {
  store: Pick<Store, "bots" | "patchBot">;
  cfg: AppConfig;
  registry: Pick<ProviderRegistry, "get" | "forgetSnapshots">;
  decider: Pick<Decider, "testKey">;
  providerConfigs(): InstanceConfigMap;
  providerConfigBusy: BusyFlag;
  checkedModelSelection(raw: unknown, current?: { selection: ModelSelection; busy: boolean }, requireAvailableModel?: boolean): ModelSelectionCheck;
  policyModelRefusal(instance: { instanceId: string; driverKind: string }): string | undefined;
  configStatus(): ConfigStatus;
  configForAccess(status: ConfigStatus, auth: RequestAuth): unknown;
  revokeEngineCapabilities(engines: ReadonlySet<string>): void;
  reloadProviders(before: Record<string, unknown>): Promise<void>;
  broadcast(payload: Record<string, unknown>): void;
  drainQueuedSends(): void;
}

export function createConfigRoutes(deps: ConfigRouteDeps): RouteHandler {
  const {
    cfg, registry, decider,
    providerConfigs,
    providerConfigBusy,
    checkedModelSelection, policyModelRefusal, configStatus,
    configForAccess, revokeEngineCapabilities, reloadProviders, broadcast, drainQueuedSends,
  } = deps;
  return async ({ req, res, url, path, method, auth, json, readBody }) => {
    // API keys are never echoed back: booleans only.
    if (method === "GET" && path === "/api/config") {
      return json(res, 200, configForAccess(configStatus(), auth));
    }
    // Security: the one read-back of a saved API key, for the Settings eye toggle. A paired phone never receives it.
    if (method === "GET" && path === "/api/config/api-key") {
      if (!ownerOrAdmin(auth) || fromPairedDevice(req, auth)) {
        return json(res, 403, { error: "API keys can only be viewed on your computer, not from a phone." });
      }
      const id = url.searchParams.get("id");
      const readers: Record<string, () => string | undefined> = {
        deepseek: () => cfg.deepseek?.key,
        qwenApi: () => cfg.qwenApi?.key,
        openaiCompat: () => cfg.openaiCompat?.key,
        jev: () => cfg.decider?.key,
        customDecider: () => cfg.decider?.customKey,
        aliyunImage: () => cfg.imageGen?.aliyunKey,
        box: () => cfg.box?.token,
      };
      const read = id ? readers[id] : undefined;
      if (!read) return json(res, 400, { error: "Unknown API provider" });
      return json(res, 200, { key: read() ?? "" });
    }
    if ((method === "PUT" || method === "PATCH") && path === "/api/config") {
      const body = await readBody(req);
      const pairedDevice = fromPairedDevice(req, auth);
      if (pairedDevice && !isPhoneKeyPatch(body)) {
        return json(res, 403, { error: "From a phone, only API keys can be changed. Change other settings on your computer." });
      }
      const patch = parseConfigPatchForPerson(body);
      if (patch.newBotDefaults) {
        if (patch.newBotDefaults.profile.modelSelection) {
          const checked = checkedModelSelection(patch.newBotDefaults.profile.modelSelection);
          if (!checked.ok) return json(res, checked.status, refusalBody(checked));
          patch.newBotDefaults.profile.modelSelection = checked.selection;
        }
        for (const skill of patch.newBotDefaults.skills) {
          const parsed = parseSkillMd(skill.text);
          if ("error" in parsed || parsed.name !== skill.name) return json(res, 400, { error: "Skill name does not match its contents" });
        }
      }
      if (patch.automaticRecovery?.enabled) {
        const checked = checkedModelSelection(patch.automaticRecovery.backup, undefined, true);
        if (!checked.ok) return json(res, checked.status, refusalBody(checked));
        const target = registry.get(checked.selection.instanceId)!;
        if (!target.enabled) return json(res, 400, { error: "Enable the backup engine before selecting it for recovery." });
        const refusal = policyModelRefusal(target);
        if (refusal) return json(res, 403, { error: refusal, code: "managed_policy" });
        patch.automaticRecovery.backup = checked.selection;
      }
      if (!Object.keys(patch).length) return json(res, 400, { error: "nothing to save" });
      for (const apiKey of ["deepseek", "qwenApi", "openaiCompat"] as const) {
        const section = patch[apiKey];
        if (section?.url !== undefined && section.url.trim() !== "") {
          const check = normalizeAndValidateApiUrl(section.url);
          if (!check.ok) return json(res, 400, { error: check.error });
          patch[apiKey] = { ...section, url: check.url };
        }
      }
      if (patch.decider) {
        const planned = deciderSavePatch(patch.decider, cfg.decider, { included: deciderIncludedHere(), shared: deciderBorrowedKey(cfg) });
        if (!planned.ok) return json(res, 400, refusalBody(planned));
        patch.decider = planned.patch;
      }
      if (providerConfigBusy.get()) return json(res, 409, { error: "provider settings are already being updated" });
      providerConfigBusy.set(true);
      try {
      const deciderKey = patch.decider ? deciderPatchKey(patch.decider, cfg.decider) : null;
      if (deciderKey) {
        const check = await decider.testKey(deciderKey.check);
        if (!check.ok && check.reason === "rejected") {
          return json(res, 400, { ...userError(DECIDER_KEY_ERROR[deciderKey.provider]), code: "decider_rejected" });
        }
      }
      const resetKeys = PROVIDER_KEY_KINDS.flatMap((kind) => {
        const next = patch[kind]?.key;
        return next === undefined ? [] : [cfg[kind]?.key, next];
      });
      const enginesBefore = engineLaunches(providerConfigs());
      // Only the desktop's own save has put the key in the encrypted store; a phone's must land in config.json.
      const externalSecretStorage = !pairedDevice && url.searchParams.get("secretStorage") === "external";
      if (externalSecretStorage) {
          // Supplied credentials are already in the OS-encrypted store: tombstone them so no older plaintext survives the merge.
          const persisted = structuredClone(patch);
          if (persisted.anthropic?.key !== undefined) persisted.anthropic.key = "";
          if (persisted.deepseek?.key !== undefined) persisted.deepseek.key = "";
          if (persisted.qwenApi?.key !== undefined) persisted.qwenApi.key = "";
          if (persisted.openaiCompat?.key !== undefined) persisted.openaiCompat.key = "";
          if (persisted.box?.token !== undefined) persisted.box.token = "";
          if (persisted.decider?.key !== undefined) persisted.decider.key = "";
          if (persisted.decider?.openrouterKey !== undefined) persisted.decider.openrouterKey = "";
          if (persisted.decider?.workersAiToken !== undefined) persisted.decider.workersAiToken = "";
          if (persisted.decider?.customKey !== undefined) persisted.decider.customKey = "";
          if (persisted.imageGen?.aliyunKey !== undefined) persisted.imageGen.aliyunKey = "";
          if (persisted.imageGen?.key !== undefined) persisted.imageGen.key = "";
          if (persisted.imageGen?.customApiKey !== undefined) persisted.imageGen.customApiKey = "";
          if (persisted.imageGen?.geminiKey !== undefined) persisted.imageGen.geminiKey = "";
          if (persisted.imageGen?.xaiKey !== undefined) persisted.imageGen.xaiKey = "";
          if (persisted.imageGen?.openrouterKey !== undefined) persisted.imageGen.openrouterKey = "";
          if (persisted.treg?.key !== undefined) persisted.treg.key = "";
          saveConfig(persisted);
      } else {
          saveConfig(patch);
          // loadConfig prefers env over the file for credentials, so the env must follow the save.
      }
      syncCredentialEnv(patch);
      Object.assign(cfg, loadConfig());
      for (const key of resetKeys) if (key) forgetKey(key);
      // A saved key reaches an engine through the environment its status read uses, often with no reload.
      if (patchMayChangeEngineStatus(patch)) registry.forgetSnapshots();
      const changedEngines = new Set(changedInstanceIds(enginesBefore, engineLaunches(providerConfigs())));
      // Revoked before any await: a changed engine's old children are invalid at once.
      revokeEngineCapabilities(changedEngines);
      let reloadError: unknown;
      if (changedEngines.size > 0) {
        try { await reloadProviders(enginesBefore); }
        catch (error) { reloadError = error; }
      }
      const status = configStatus();
      broadcast({ kind: "config", ...status });
      if (patch.threads !== undefined) drainQueuedSends();
      if (reloadError) throw reloadError;
      return json(res, 200, configForAccess(status, auth) as object);
      } finally {
        providerConfigBusy.set(false);
      }
    }
    return PASS;
  };
}
