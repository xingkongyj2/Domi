import { createHash } from "node:crypto";
import { join } from "node:path";
import { DEEPSEEK_BASE_URLS, DEEPSEEK_DEFAULT_BASE_URL, DEEPSEEK_DEFAULT_MODEL, DEEPSEEK_MODELS, resolveThinkingEnabled } from "../../../shared/api-providers.ts";
import { DATA_DIR } from "../../config.ts";
import type { DriverCreateInput, ProviderDriver } from "../../contracts.ts";
import { DSH_ARGS, DSH_VERSION } from "../../engine-versions.ts";
import { DEEPSEEK_API_INSTANCE } from "../../instance-fleets.ts";
import { OpenAICompatDriver, type OpenAICompatConfig, compatKey } from "../openai-compat.ts";
import { createAcpDriver, type AcpSupport } from "./core.ts";
import { dshInstalled, ensureDeepSeekHarness } from "./deepseek-install.ts";

type ApiInput = DriverCreateInput<OpenAICompatConfig>;

export function usesDeepSeekHarness({ instanceId, config, enabled, environment }: ApiInput): boolean {
  return instanceId === DEEPSEEK_API_INSTANCE && enabled && config.tools !== false && config.preset === "deepseek"
    && DEEPSEEK_BASE_URLS.some(base => config.url === base) && Boolean(compatKey(config, environment));
}

type Session = Parameters<NonNullable<AcpSupport["configureSession"]>>[0];

export async function configureDeepSeek(session: Pick<Session, "request" | "sessionId" | "configOptions" | "turn">, thinking: boolean) {
  const { request, sessionId, turn } = session;
  let options = session.configOptions;
  const select = async (configId: string, value: string) => {
    const current = () => options.find(option => option.id === configId)?.currentValue;
    if (current() === value) return;
    const result = await request("session/set_config_option", { sessionId, configId, value });
    options = Array.isArray(result?.configOptions) ? result.configOptions : [];
    if (current() !== value) throw new Error("DeepSeek Harness did not confirm " + configId);
  };
  // DSH 0.4.0-rc.2 identifies ACP models by a JSON-encoded [provider, model] pair.
  await select("model", JSON.stringify(["deepseek-official", turn.model]));
  const effort = turn.variant ?? turn.effort;
  const enabled = resolveThinkingEnabled(thinking, true, effort);
  await select("reasoning_effort", !enabled ? "off" : effort === "low" || effort === "max" ? effort : "high");
}

export const DeepSeekHarnessDriver: ProviderDriver<OpenAICompatConfig> = {
  ...OpenAICompatDriver,
  driverKind: "deepseekHarness",
  metadata: { displayName: "DeepSeek Harness", access: "api" },
  models: { default: DEEPSEEK_DEFAULT_MODEL, options: DEEPSEEK_MODELS.map(({ id, label }) => ({ id, label })) },
  async create(input) {
    if (!usesDeepSeekHarness(input)) throw new Error("DeepSeek Harness requires a configured DeepSeek API account.");
    const chat = await OpenAICompatDriver.create(input);
    const driver = createAcpDriver({
      driverKind: "deepseekHarness", displayName: "DeepSeek Harness", defaultCli: "dsh",
      models: chat.models, nativeSource: "deepseek.acp", backgroundText: false,
      spawnArgs: () => [...DSH_ARGS],
      resolveCommand: async () => ({ command: await ensureDeepSeekHarness() }),
      credentialEnv: ["DEEPSEEK_API_KEY"],
      transformEnv(env, _, __, account) {
        for (const name of Object.keys(env)) if (name.startsWith("DSH_") || name.startsWith("DEEPSEEK_")) delete env[name];
        env.DEEPSEEK_API_KEY = account.DEEPSEEK_API_KEY;
        env.DEEPSEEK_BASE_URL = DEEPSEEK_DEFAULT_BASE_URL + "/anthropic";
      },
      applyTurnEnv(env, { threadId, fullAuto }) {
        const folder = createHash("sha256").update(threadId).digest("hex");
        env.DSH_HOME = join(DATA_DIR, "providers", "deepseek", folder);
        env.DSH_PERMISSION_MODE = fullAuto ? "danger-full-access" : "workspace-write";
      },
      isAuthenticated: env => Boolean(env.DEEPSEEK_API_KEY),
      requireAuthenticationBeforeSpawn: true, loginNote: "Enter a DeepSeek API key in Settings.",
      pickAuthMethod: () => null, authFailure: "continue",
      resumeMethod: "resume", restartOnMcpChange: true, closeBeforeLiveLoad: true,
      ownMcpOverHttp: "advertised", sanitizeToolPayload: true,
      resolveTurnModel: model => model || chat.models.default,
      configureSession: session => configureDeepSeek(session, input.config.thinkingEnabled ?? true),
      buildPromptText: turn => turn.system ? turn.system + "\n\n" + turn.text : turn.text,
    });
    const harness = await driver.create({
      ...input, config: driver.defaultConfig(), environment: { DEEPSEEK_API_KEY: compatKey(input.config, input.environment) },
    });
    return {
      ...harness,
      get models() { return chat.models; },
      refreshModels: chat.refreshModels,
      generateText: chat.generateText,
      adapter: { ...harness.adapter, capabilities: { ...harness.adapter.capabilities, modelVariants: true } },
      async snapshot() {
        const status = await chat.snapshot();
        return status.state === "available" && dshInstalled() ? { ...status, version: DSH_VERSION + " (DeepSeek Harness)" } : status;
      },
      async dispose() { await Promise.all([harness.dispose(), chat.dispose()]); },
    };
  },
};
